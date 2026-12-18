const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { Product, Category, SellerProfile } = require('../../database/models');
const { ApiError } = require('../../utils/api-error');
const { createUserNotification, createAdminNotifications } = require('../notifications/notification.service');

function objectId(value) {
  return new mongoose.Types.ObjectId(value);
}

function slugify(value) {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 190);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function validateCategoryPair({ audience, categoryId, subcategoryId }) {
  const [category, subcategory] = await Promise.all([
    Category.findById(categoryId).select('parent audience isActive'),
    Category.findById(subcategoryId).select('parent audience isActive'),
  ]);
  if (!category || !category.isActive || category.parent || category.audience !== audience) {
    throw new ApiError(400, 'Choose an active top-level category for the selected audience.', [{ field: 'body.category' }], 'INVALID_CATEGORY');
  }
  if (!subcategory || !subcategory.isActive || String(subcategory.parent) !== String(category._id) || subcategory.audience !== audience) {
    throw new ApiError(400, 'Choose an active subcategory belonging to the selected category.', [{ field: 'body.subcategory' }], 'INVALID_SUBCATEGORY');
  }
  return { category: category._id, subcategory: subcategory._id };
}

function productDto(product, { publicView = false } = {}) {
  const result = {
    id: String(product._id),
    name: product.name,
    slug: product.slug,
    description: product.description,
    audience: product.audience,
    category: product.categoryInfo
      ? { id: String(product.categoryInfo._id), name: product.categoryInfo.name, slug: product.categoryInfo.slug }
      : product.category,
    subcategory: product.subcategoryInfo
      ? { id: String(product.subcategoryInfo._id), name: product.subcategoryInfo.name, slug: product.subcategoryInfo.slug }
      : product.subcategory,
    brand: product.brand,
    images: product.images,
    variants: product.variants.filter((variant) => !publicView || variant.isActive).map((variant) => ({
      id: String(variant._id),
      sku: variant.sku,
      size: variant.size,
      color: variant.color,
      stock: variant.stock,
      priceMinorUnits: variant.priceMinorUnits,
      discountPriceMinorUnits: variant.discountPriceMinorUnits,
      isActive: variant.isActive,
      available: Boolean(variant.isActive && variant.stock > 0),
    })),
    currency: product.currency,
    status: product.status,
    approvalStatus: product.approvalStatus,
    isPublished: product.isPublished,
    isFeatured: Boolean(product.isFeatured),
    rejectionReason: product.rejectionReason,
    ratingAverage: product.ratingAverage,
    ratingCount: product.ratingCount,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
  if (product.sellerInfo) {
    result.seller = {
      shopName: product.sellerInfo.storeName,
      slug: product.sellerInfo.slug,
      shopLogo: product.sellerInfo.logoUrl,
    };
  }
  if (!publicView) {
    result.reviewedAt = product.reviewedAt;
    result.approvalHistory = (product.approvalHistory || []).map((entry) => ({
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      changedAt: entry.changedAt,
      changedBy: entry.changedBy ? String(entry.changedBy) : null,
      reason: entry.reason,
    }));
    result.deletedAt = product.deletedAt;
  }
  return result;
}

async function notifyAdminsProductPending(product) {
  await createAdminNotifications({
    type: 'product_pending_approval',
    title: 'Product pending approval',
    message: `${product.name} is awaiting approval.`,
    link: '/admin/products',
    data: { productId: String(product._id) },
  });
}

function buildMatch(query, { sellerId, publicOnly = false, pendingOnly = false } = {}) {
  const match = { deletedAt: null };
  if (sellerId) match.seller = sellerId;
  if (pendingOnly) match.approvalStatus = 'pending_approval';
  if (publicOnly) {
    match.approvalStatus = 'approved';
    match.isPublished = true;
    match.status = { $in: ['active', 'out_of_stock'] };
  }
  if (query.audience) match.audience = query.audience;
  if (query.category) match.category = objectId(query.category);
  if (query.subcategory) match.subcategory = objectId(query.subcategory);
  if (query.currency) match.currency = query.currency;
  if (query.approvalStatus) match.approvalStatus = query.approvalStatus;
  if (query.status) match.status = query.status;
  if (publicOnly && query.featured !== undefined) match.isFeatured = query.featured;
  if (publicOnly && query.rating !== undefined) match.ratingAverage = { $gte: query.rating };
  if (query.q && !publicOnly) match.$text = { $search: query.q };

  const variantMatch = { isActive: true };
  if (publicOnly && query.sort === 'deals') variantMatch.discountPriceMinorUnits = { $ne: null };
  if (query.size) variantMatch.size = query.size;
  if (query.color) variantMatch.color = new RegExp(`^${escapeRegex(query.color)}$`, 'i');
  if (query.stock === 'in_stock') variantMatch.stock = { $gt: 0 };
  if (query.stock === 'out_of_stock') variantMatch.stock = 0;
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const range = {};
    if (query.minPrice !== undefined) range.$gte = query.minPrice;
    if (query.maxPrice !== undefined) range.$lte = query.maxPrice;
    variantMatch.$or = [
      { discountPriceMinorUnits: range },
      { discountPriceMinorUnits: null, priceMinorUnits: range },
    ];
  }
  if (Object.keys(variantMatch).length > 1 || query.stock) {
    match.variants = { $elemMatch: variantMatch };
  }
  if (publicOnly && query.stock === 'in_stock') match.status = 'active';
  return match;
}

function sortStage(sort = 'latest', hasSearch = false) {
  const result = {};
  if (hasSearch) result._searchScore = -1;
  if (sort === 'oldest') result.createdAt = 1;
  else if (sort === 'price_asc') result._sortPrice = 1;
  else if (sort === 'price_desc') result._sortPrice = -1;
  else if (sort === 'deals') {
    result._discountRate = -1;
    result.createdAt = -1;
  }
  else if (sort === 'popular') {
    result.ratingCount = -1;
    result.ratingAverage = -1;
    result.createdAt = -1;
  } else result.createdAt = -1;
  result._id = sort === 'oldest' ? 1 : -1;
  return result;
}

const effectivePrice = {
  $min: {
    $map: {
      input: { $filter: { input: '$variants', as: 'variant', cond: { $eq: ['$$variant.isActive', true] } } },
      as: 'variant',
      in: { $ifNull: ['$$variant.discountPriceMinorUnits', '$$variant.priceMinorUnits'] },
    },
  },
};

const effectiveDiscountRate = {
  $max: {
    $map: {
      input: {
        $filter: {
          input: '$variants',
          as: 'variant',
          cond: {
            $and: [
              { $eq: ['$$variant.isActive', true] },
              { $ne: ['$$variant.discountPriceMinorUnits', null] },
            ],
          },
        },
      },
      as: 'variant',
      in: {
        $divide: [
          { $subtract: ['$$variant.priceMinorUnits', '$$variant.discountPriceMinorUnits'] },
          '$$variant.priceMinorUnits',
        ],
      },
    },
  },
};

function listingPipeline(match, query, { publicView = false, includeSeller = false } = {}) {
  const pipeline = [{ $match: match }];
  if (query.q && !publicView) pipeline.push({ $addFields: { _searchScore: { $meta: 'textScore' } } });
  if (publicView || includeSeller) {
    pipeline.push(
      {
        $lookup: {
          from: 'sellerProfiles',
          let: { sellerId: '$seller' },
          pipeline: [
            { $match: { $expr: { $and: [{ $eq: ['$_id', '$$sellerId'] }, ...(publicView ? [{ $eq: ['$approvalStatus', 'approved'] }] : [])] } } },
            { $project: { storeName: 1, slug: 1, logoUrl: 1, approvalStatus: 1 } },
          ],
          as: 'sellerInfo',
        },
      },
      { $unwind: '$sellerInfo' },
    );
  }
  if (publicView) {
    pipeline.push(
      { $lookup: { from: 'categories', localField: 'category', foreignField: '_id', as: 'categoryInfo' } },
      { $unwind: '$categoryInfo' },
      { $lookup: { from: 'categories', localField: 'subcategory', foreignField: '_id', as: 'subcategoryInfo' } },
      { $unwind: '$subcategoryInfo' },
      {
        $match: {
          'categoryInfo.isActive': true,
          'subcategoryInfo.isActive': true,
          ...(query.q ? {
            $or: [
              { name: new RegExp(escapeRegex(query.q), 'i') },
              { brand: new RegExp(escapeRegex(query.q), 'i') },
              { 'categoryInfo.name': new RegExp(escapeRegex(query.q), 'i') },
              { 'subcategoryInfo.name': new RegExp(escapeRegex(query.q), 'i') },
            ],
          } : {}),
          $expr: {
            $and: [
              { $eq: ['$categoryInfo.parent', null] },
              { $eq: ['$categoryInfo.audience', '$audience'] },
              { $eq: ['$subcategoryInfo.parent', '$categoryInfo._id'] },
              { $eq: ['$subcategoryInfo.audience', '$audience'] },
            ],
          },
        },
      },
    );
  }
  if (query.sort === 'price_asc' || query.sort === 'price_desc') {
    pipeline.push({ $addFields: { _sortPrice: effectivePrice } });
  } else if (query.sort === 'deals') {
    pipeline.push({ $addFields: { _discountRate: effectiveDiscountRate } });
  }
  pipeline.push({
    $facet: {
      items: [
        { $sort: sortStage(query.sort, Boolean(query.q && !publicView)) },
        { $skip: (query.page - 1) * query.limit },
        { $limit: query.limit },
        { $project: { _searchScore: 0, _sortPrice: 0, _discountRate: 0 } },
      ],
      pagination: [{ $count: 'total' }],
    },
  });
  return pipeline;
}

async function listProducts(query, options = {}) {
  const match = buildMatch(query, options);
  const [result] = await Product.aggregate(listingPipeline(match, query, options));
  const items = result ? result.items : [];
  const total = result && result.pagination[0] ? result.pagination[0].total : 0;
  return {
    items: items.map((item) => productDto(item, { publicView: options.publicView })),
    pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) },
  };
}

async function createSellerProduct(sellerId, input) {
  const categories = await validateCategoryPair({ audience: input.audience, categoryId: input.category, subcategoryId: input.subcategory });
  const baseSlug = slugify(input.name) || 'product';
  const product = new Product({
    ...input,
    images: input.images.map((image, index) => ({ ...image, position: image.position ?? index })),
    seller: sellerId,
    ...categories,
    slug: `${baseSlug}-${crypto.randomBytes(6).toString('hex')}`,
    approvalStatus: 'pending_approval',
    isPublished: false,
    approvalHistory: [{ fromStatus: 'draft', toStatus: 'pending_approval', changedBy: sellerId, reason: 'Submitted by seller on creation.' }],
  });
  await product.save();
  await notifyAdminsProductPending(product);
  return productDto(product.toObject());
}

async function listSellerProducts(sellerId, query) {
  return listProducts(query, { sellerId });
}

async function loadOwnedProduct(productId, sellerId) {
  return Product.findOne({ _id: productId, seller: sellerId, deletedAt: null });
}

async function getSellerProduct(product) {
  return productDto(product.toObject());
}

async function updateSellerProduct(product, actorId, input) {
  const contentFields = ['name', 'description', 'audience', 'category', 'subcategory', 'brand', 'images', 'variants', 'currency'];
  const storedVariants = product.variants.map((variant) => variant.toObject());
  const storedImages = product.images.map((image) => image.toObject());
  const comparable = (field, value) => {
    if (field === 'category' || field === 'subcategory') return String(value).toLowerCase();
    if (field === 'images') return JSON.stringify(value.map((image, index) => ({
      url: image.url, publicId: image.publicId || '', altText: image.altText || '', width: image.width ?? null,
      height: image.height ?? null, format: image.format || '', position: image.position ?? index,
    })));
    if (field === 'variants') return JSON.stringify(value.map((variant) => ({
      sku: variant.sku.toUpperCase(), size: variant.size, color: variant.color.trim(),
      priceMinorUnits: variant.priceMinorUnits,
      discountPriceMinorUnits: variant.discountPriceMinorUnits ?? null, isActive: variant.isActive !== false,
    })));
    return value ?? '';
  };
  const stored = { ...product.toObject(), category: product.category, subcategory: product.subcategory, images: storedImages, variants: storedVariants };
  const changedContent = contentFields.some((field) => input[field] !== undefined
    && comparable(field, input[field]) !== comparable(field, stored[field]));
  const audience = input.audience || product.audience;
  const categoryId = input.category || String(product.category);
  const subcategoryId = input.subcategory || String(product.subcategory);
  const classificationChanged = input.audience !== undefined || input.category !== undefined || input.subcategory !== undefined;
  const categories = classificationChanged
    ? await validateCategoryPair({ audience, categoryId, subcategoryId })
    : { category: product.category, subcategory: product.subcategory };

  for (const field of contentFields) {
    if (input[field] === undefined || field === 'category' || field === 'subcategory') continue;
    if (field === 'images') {
      product.images = input.images.map((image, index) => ({ ...image, position: image.position ?? index }));
    } else if (field === 'variants') {
      const oldVariants = storedVariants.map((variant) => ({ ...variant }));
      const usedIds = new Set();
      const nextVariants = input.variants.map((incoming) => {
        const found = oldVariants.find((variant) => !usedIds.has(String(variant._id))
          && variant.sku.toUpperCase() === incoming.sku.toUpperCase())
          || oldVariants.find((variant) => !usedIds.has(String(variant._id))
            && variant.size === incoming.size
            && variant.color.trim().toLowerCase() === incoming.color.trim().toLowerCase());
        if (found) usedIds.add(String(found._id));
        return { ...incoming, ...(found ? { _id: found._id } : {}) };
      });
      for (const variant of oldVariants) {
        if (!usedIds.has(String(variant._id))) nextVariants.push({ ...variant, stock: 0, isActive: false });
      }
      product.variants = nextVariants;
    } else {
      product[field] = input[field];
    }
  }
  product.audience = audience;
  product.category = categories.category;
  product.subcategory = categories.subcategory;
  if (input.status) product.status = input.status;

  const needsApproval = changedContent && product.approvalStatus !== 'pending_approval';
  if (needsApproval) {
    const fromStatus = product.approvalStatus;
    product.approvalStatus = 'pending_approval';
    product.isPublished = false;
    product.reviewedBy = null;
    product.reviewedAt = null;
    product.rejectionReason = '';
    product.approvalHistory.push({
      fromStatus,
      toStatus: 'pending_approval',
      changedBy: actorId,
      changedAt: new Date(),
      reason: 'Seller updated product content and resubmitted it for approval.',
    });
    if (product.approvalHistory.length > 50) product.approvalHistory.splice(0, product.approvalHistory.length - 50);
  }
  await product.save();
  if (needsApproval) await notifyAdminsProductPending(product);
  return productDto(product.toObject());
}

async function softDeleteSellerProduct(product, actorId) {
  product.deletedAt = new Date();
  product.deletedBy = actorId;
  product.status = 'archived';
  product.isPublished = false;
  await product.save();
  return { id: String(product._id), deletedAt: product.deletedAt };
}

async function updateVariantStock(product, variantId, stock) {
  const variant = product.variants.id(variantId);
  if (!variant || !variant.isActive) throw new ApiError(404, 'Product variant not found.', [], 'VARIANT_NOT_FOUND');
  variant.stock = stock;
  await product.save();
  return productDto(product.toObject());
}

async function getPublicCategories(audience) {
  const rootFilter = { parent: null, isActive: true };
  if (audience) rootFilter.audience = audience;
  const roots = await Category.find(rootFilter).sort({ sortOrder: 1, name: 1 }).lean();
  const children = await Category.find({ parent: { $in: roots.map((root) => root._id) }, isActive: true })
    .sort({ sortOrder: 1, name: 1 }).lean();
  return roots.map((root) => ({
    id: String(root._id),
    name: root.name,
    slug: root.slug,
    audience: root.audience,
    subcategories: children.filter((child) => String(child.parent) === String(root._id)).map((child) => ({
      id: String(child._id),
      name: child.name,
      slug: child.slug,
    })),
  }));
}

async function getPublicProduct(slug) {
  const query = { page: 1, limit: 1, sort: 'latest' };
  const pipeline = listingPipeline(buildMatch({}, { publicOnly: true }), query, { publicView: true });
  pipeline.splice(1, 0, { $match: { slug } });
  const [result] = await Product.aggregate(pipeline);
  const product = result && result.items[0];
  if (!product) throw new ApiError(404, 'Product not found.', [], 'PRODUCT_NOT_FOUND');
  return productDto(product, { publicView: true });
}

async function listPendingProducts(query) {
  return listProducts(query, { pendingOnly: true, includeSeller: true });
}

async function reviewProduct(productId, adminId, { decision, reason }) {
  const product = await Product.findOne({ _id: productId, deletedAt: null });
  if (!product) throw new ApiError(404, 'Product not found.', [], 'PRODUCT_NOT_FOUND');
  if (product.approvalStatus !== 'pending_approval' || product.deletedAt) {
    throw new ApiError(409, 'Only products pending approval can be reviewed.', [], 'PRODUCT_NOT_PENDING');
  }
  const fromStatus = product.approvalStatus;
  const changedAt = new Date();
  product.approvalStatus = decision;
  product.isPublished = decision === 'approved';
  if (decision !== 'approved') product.isFeatured = false;
  product.rejectionReason = decision === 'rejected' ? reason : '';
  product.reviewedBy = adminId;
  product.reviewedAt = changedAt;
  product.approvalHistory.push({ fromStatus, toStatus: decision, changedBy: adminId, changedAt, reason: reason || '' });
  if (product.approvalHistory.length > 50) product.approvalHistory.splice(0, product.approvalHistory.length - 50);
  await product.save();
  const seller = await SellerProfile.findById(product.seller).select('user').lean();
  if (seller?.user) {
    await createUserNotification(seller.user, {
      type: decision === 'approved' ? 'product_approved' : 'product_rejected',
      title: decision === 'approved' ? 'Product approved' : 'Product rejected',
      message: decision === 'approved' ? `${product.name} is approved and can be published.` : `${product.name} was rejected. ${reason}`.trim(),
      link: '/seller/products', data: { productId: String(product._id), decision, reason: reason || '' },
    });
  }
  return productDto(product.toObject());
}

async function setFeaturedProduct(productId, isFeatured) {
  const product = await Product.findOne({ _id: productId, deletedAt: null });
  if (!product) throw new ApiError(404, 'Product not found.', [], 'PRODUCT_NOT_FOUND');
  if (isFeatured && (product.approvalStatus !== 'approved' || !product.isPublished || !['active', 'out_of_stock'].includes(product.status))) {
    throw new ApiError(409, 'Only published products can be featured.', [], 'PRODUCT_NOT_PUBLISHED');
  }
  product.isFeatured = isFeatured;
  await product.save();
  return productDto(product.toObject(), { publicView: true });
}

async function listPublicProducts(query) {
  return listProducts(query, { publicOnly: true, publicView: true, includeSeller: true });
}

module.exports = {
  createSellerProduct,
  listSellerProducts,
  loadOwnedProduct,
  getSellerProduct,
  updateSellerProduct,
  softDeleteSellerProduct,
  updateVariantStock,
  getPublicCategories,
  getPublicProduct,
  listPendingProducts,
  reviewProduct,
  setFeaturedProduct,
  listPublicProducts,
  productDto,
};
