const {
  User, Session, SellerProfile, Product, Order, Banner, Coupon, Category,
} = require('../../database/models');
const { ApiError } = require('../../utils/api-error');
const { createUserNotification, createBroadcastNotification } = require('../notifications/notification.service');

const HISTORY_LIMIT = 50;
const ACTIVE_PAID_ORDER = { paymentStatus: 'paid', status: { $nin: ['CANCELLED', 'cancelled', 'refunded', 'REFUNDED'] } };

function escapeRegex(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function paginate(items, total, page, limit) {
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}
function appendHistory(list, entry) {
  list.push(entry);
  if (list.length > HISTORY_LIMIT) list.splice(0, list.length - HISTORY_LIMIT);
}
function notFound(message, code) { throw new ApiError(404, message, [], code); }
function conflict(message, code) { throw new ApiError(409, message, [], code); }
function safeSeller(profile) {
  return {
    id: String(profile._id), user: profile.userInfo || { id: String(profile.user) },
    shopName: profile.storeName, slug: profile.slug, description: profile.description,
    approvalStatus: profile.approvalStatus, rejectionReason: profile.rejectionReason,
    gstNumber: profile.gstNumber || '', storeAddress: profile.storeAddress || null,
    contactEmail: profile.contactEmail, contactPhone: profile.contactPhone, shopLogo: profile.logoUrl,
    reviewedBy: profile.reviewedBy, reviewedAt: profile.reviewedAt,
    approvalStatusChangedBy: profile.approvalStatusChangedBy,
    approvalStatusChangedAt: profile.approvalStatusChangedAt,
    approvalHistory: profile.approvalHistory, createdAt: profile.createdAt, updatedAt: profile.updatedAt,
  };
}

async function getDashboardAnalytics(now = new Date()) {
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const [users, sellers, products, orders, revenue] = await Promise.all([
    User.aggregate([{ $match: { role: 'USER' } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    SellerProfile.aggregate([{ $group: { _id: '$approvalStatus', count: { $sum: 1 } } }]),
    Product.aggregate([{ $match: { deletedAt: null } }, { $group: { _id: '$approvalStatus', count: { $sum: 1 } } }]),
    Order.countDocuments({}),
    Order.aggregate([
      { $match: ACTIVE_PAID_ORDER },
      { $group: {
        _id: '$currency',
        lifetimeGrossPaidMinorUnits: { $sum: '$grandTotalMinorUnits' },
        lifetimeDiscountMinorUnits: { $sum: '$discountTotalMinorUnits' },
        last30DaysGrossPaidMinorUnits: { $sum: { $cond: [{ $gte: ['$paidAt', since] }, '$grandTotalMinorUnits', 0] } },
        paidOrders: { $sum: 1 },
      } },
      { $sort: { _id: 1 } },
    ]),
  ]);
  const count = (rows, key) => (rows.find((row) => row._id === key) || {}).count || 0;
  return {
    asOf: now,
    users: { total: users.reduce((sum, row) => sum + row.count, 0), active: count(users, 'active'), disabled: count(users, 'disabled') },
    sellers: {
      total: sellers.reduce((sum, row) => sum + row.count, 0),
      pending: count(sellers, 'pending') + count(sellers, 'pending_reapproval'),
      approved: count(sellers, 'approved'), rejected: count(sellers, 'rejected'), suspended: count(sellers, 'suspended'),
    },
    products: {
      total: products.reduce((sum, row) => sum + row.count, 0),
      pending: count(products, 'pending_approval'), approved: count(products, 'approved'),
      rejected: count(products, 'rejected'),
    },
    totalOrders: orders,
    revenue: {
      basis: 'Gross totals for paid orders, grouped by currency; excludes cancelled and fully refunded orders. Partially refunded orders are included at original gross value.',
      byCurrency: revenue.map(({ _id, ...row }) => ({ currency: _id, ...row })),
    },
  };
}

async function listSellers(query) {
  const match = {};
  if (query.status) match.approvalStatus = query.status;
  const search = query.q ? new RegExp(escapeRegex(query.q), 'i') : null;
  const direction = query.sort === 'oldest' ? 1 : -1;
  const [result] = await SellerProfile.aggregate([
    { $match: match },
    { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'userInfo' } },
    { $unwind: '$userInfo' },
    ...(search ? [{ $match: { $or: [{ storeName: search }, { slug: search }, { 'userInfo.name': search }, { 'userInfo.email': search }] } }] : []),
    { $sort: { createdAt: direction, _id: direction } },
    { $facet: {
      items: [{ $skip: (query.page - 1) * query.limit }, { $limit: query.limit }, { $project: {
        storeName: 1, slug: 1, approvalStatus: 1, rejectionReason: 1, gstNumber: 1, storeAddress: 1,
        contactEmail: 1, contactPhone: 1, logoUrl: 1, reviewedBy: 1, reviewedAt: 1,
        approvalStatusChangedBy: 1, approvalStatusChangedAt: 1, approvalHistory: 1, createdAt: 1, updatedAt: 1,
        user: { id: '$userInfo._id', name: '$userInfo.name', email: '$userInfo.email', status: '$userInfo.status', emailVerifiedAt: '$userInfo.emailVerifiedAt' },
      } }],
      total: [{ $count: 'value' }],
    } },
  ]);
  const rows = result?.items || [];
  const total = result?.total[0]?.value || 0;
  return paginate(rows.map((row) => safeSeller({ ...row, _id: row._id, user: row.user.id, userInfo: row.user })), total, query.page, query.limit);
}

async function getSeller(sellerProfileId) {
  const profile = await SellerProfile.findById(sellerProfileId).populate('user', 'name email phone status emailVerifiedAt createdAt').lean();
  if (!profile) notFound('Seller not found.', 'SELLER_NOT_FOUND');
  profile.userInfo = profile.user;
  profile.user = profile.user?._id;
  return safeSeller(profile);
}

async function changeSellerStatus(sellerProfileId, adminId, action, reason = '') {
  const profile = await SellerProfile.findById(sellerProfileId);
  if (!profile) notFound('Seller not found.', 'SELLER_NOT_FOUND');
  const user = await User.findById(profile.user).select('emailVerifiedAt status');
  if (action === 'approve' && !user?.emailVerifiedAt) conflict('Seller email must be verified before approval.', 'SELLER_EMAIL_UNVERIFIED');
  const allowed = {
    approve: { from: ['pending', 'pending_reapproval'], to: 'approved' },
    reject: { from: ['pending', 'pending_reapproval'], to: 'rejected' },
    suspend: { from: ['approved'], to: 'suspended' },
    reactivate: { from: ['suspended'], to: 'approved' },
  }[action];
  if (!allowed.from.includes(profile.approvalStatus)) {
    const verb = { approve: 'approved', reject: 'rejected', suspend: 'suspended', reactivate: 'reactivated' }[action];
    conflict(`Seller cannot be ${verb} from the current status.`, 'INVALID_SELLER_TRANSITION');
  }
  const fromStatus = profile.approvalStatus;
  const changedAt = new Date();
  profile.approvalStatus = allowed.to;
  profile.rejectionReason = action === 'reject' || action === 'suspend' ? reason : '';
  profile.approvalStatusChangedBy = adminId;
  profile.approvalStatusChangedAt = changedAt;
  if (action === 'approve' || action === 'reject') { profile.reviewedBy = adminId; profile.reviewedAt = changedAt; }
  appendHistory(profile.approvalHistory, { fromStatus, toStatus: allowed.to, changedBy: adminId, changedAt, reason });
  await profile.save();
  if (action === 'approve' || action === 'reject') {
    await createUserNotification(profile.user, {
      type: action === 'approve' ? 'seller_approved' : 'seller_rejected',
      title: action === 'approve' ? 'Seller account approved' : 'Seller account rejected',
      message: action === 'approve' ? 'Your seller account has been approved.' : `Your seller application was rejected. ${reason}`.trim(),
      link: '/seller/dashboard', data: { sellerProfileId: String(profile._id), status: allowed.to },
    });
  }
  return getSeller(profile._id);
}

async function listUsers(query) {
  const filter = { role: 'USER' };
  if (query.status) filter.status = query.status;
  if (query.q) {
    const regex = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }
  const direction = query.sort === 'oldest' ? 1 : -1;
  const [items, total] = await Promise.all([
    User.find(filter).select('name email phone role status emailVerifiedAt statusChangedBy statusChangedAt statusHistory createdAt updatedAt')
      .sort({ createdAt: direction, _id: direction }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    User.countDocuments(filter),
  ]);
  return paginate(items.map((user) => ({ ...user, id: String(user._id), _id: undefined })), total, query.page, query.limit);
}

async function changeUserStatus(userId, adminId, status, reason = '') {
  const user = await User.findOne({ _id: userId, role: 'USER' });
  if (!user) notFound('User not found.', 'USER_NOT_FOUND');
  if (user.status === status) conflict(`User is already ${status}.`, 'USER_STATUS_UNCHANGED');
  const fromStatus = user.status;
  const changedAt = new Date();
  user.status = status;
  user.statusChangedBy = adminId;
  user.statusChangedAt = changedAt;
  appendHistory(user.statusHistory, { fromStatus, toStatus: status, changedBy: adminId, changedAt, reason });
  await user.save();
  if (status === 'disabled') await Session.updateMany({ user: user._id, revokedAt: null }, { $set: { revokedAt: changedAt } });
  return { id: String(user._id), email: user.email, status: user.status, statusChangedBy: user.statusChangedBy, statusChangedAt: user.statusChangedAt, statusHistory: user.statusHistory };
}

function bannerDto(banner) {
  return {
    id: String(banner._id), title: banner.title, imageUrl: banner.imageUrl, redirectUrl: banner.targetUrl,
    placement: banner.placement, category: banner.category, isActive: banner.isActive,
    displayOrder: banner.sortOrder, startsAt: banner.startsAt, endsAt: banner.endsAt,
    createdBy: banner.createdBy, updatedBy: banner.updatedBy, deletedAt: banner.deletedAt,
    deletedBy: banner.deletedBy, changeHistory: banner.changeHistory, createdAt: banner.createdAt, updatedAt: banner.updatedAt,
  };
}
async function validateBannerCategory(input) {
  const placement = input.placement;
  if (placement === 'category') {
    const categoryId = input.category;
    if (!categoryId || !await Category.exists({ _id: categoryId, isActive: true })) throw new ApiError(400, 'Choose an active category for category placement.', [{ field: 'body.category' }], 'INVALID_BANNER_CATEGORY');
  }
}
async function listBanners(query) {
  const filter = { deletedAt: null };
  if (query.placement) filter.placement = query.placement;
  if (query.status === 'active') filter.isActive = true;
  if (query.status === 'inactive') filter.isActive = false;
  if (query.q) filter.title = new RegExp(escapeRegex(query.q), 'i');
  const sort = query.sort === 'latest' ? { createdAt: -1 } : query.sort === 'oldest' ? { createdAt: 1 } : { sortOrder: 1, createdAt: -1 };
  const [items, total] = await Promise.all([Banner.find(filter).sort(sort).skip((query.page - 1) * query.limit).limit(query.limit).lean(), Banner.countDocuments(filter)]);
  return paginate(items.map(bannerDto), total, query.page, query.limit);
}
async function getBanner(bannerId) {
  const banner = await Banner.findOne({ _id: bannerId, deletedAt: null }).lean();
  if (!banner) notFound('Banner not found.', 'BANNER_NOT_FOUND');
  return bannerDto(banner);
}
function bannerHistory(banner, action, actorId, summary) {
  appendHistory(banner.changeHistory, { action, changedBy: actorId, changedAt: new Date(), summary });
}
async function createBanner(input, adminId) {
  await validateBannerCategory(input);
  const banner = new Banner({ title: input.title, imageUrl: input.imageUrl, targetUrl: input.redirectUrl, placement: input.placement,
    category: input.placement === 'category' ? input.category : null, startsAt: input.startsAt, endsAt: input.endsAt,
    sortOrder: input.displayOrder, isActive: input.isActive, createdBy: adminId,
    changeHistory: [{ action: 'created', changedBy: adminId, summary: 'Banner created.' }],
  });
  await banner.save();
  return bannerDto(banner);
}
async function updateBanner(bannerId, input, adminId) {
  const banner = await Banner.findOne({ _id: bannerId, deletedAt: null });
  if (!banner) notFound('Banner not found.', 'BANNER_NOT_FOUND');
  const nextPlacement = input.placement ?? banner.placement;
  const nextCategory = input.category !== undefined ? input.category : banner.category;
  await validateBannerCategory({ placement: nextPlacement, category: nextCategory });
  const mapping = { title: 'title', imageUrl: 'imageUrl', redirectUrl: 'targetUrl', placement: 'placement', startsAt: 'startsAt', endsAt: 'endsAt', displayOrder: 'sortOrder', isActive: 'isActive' };
  for (const [key, modelField] of Object.entries(mapping)) if (input[key] !== undefined) banner[modelField] = input[key];
  banner.category = nextPlacement === 'category' ? nextCategory : null;
  banner.updatedBy = adminId;
  bannerHistory(banner, 'updated', adminId, `Updated fields: ${Object.keys(input).join(', ')}.`);
  await banner.save();
  return bannerDto(banner);
}
async function setBannerActive(bannerId, adminId, active) {
  const banner = await Banner.findOne({ _id: bannerId, deletedAt: null });
  if (!banner) notFound('Banner not found.', 'BANNER_NOT_FOUND');
  if (banner.isActive === active) conflict(`Banner is already ${active ? 'active' : 'inactive'}.`, 'BANNER_STATUS_UNCHANGED');
  banner.isActive = active;
  banner.updatedBy = adminId;
  bannerHistory(banner, active ? 'activated' : 'deactivated', adminId, `Banner ${active ? 'activated' : 'deactivated'}.`);
  await banner.save();
  return bannerDto(banner);
}
async function deleteBanner(bannerId, adminId) {
  const banner = await Banner.findOne({ _id: bannerId, deletedAt: null });
  if (!banner) notFound('Banner not found.', 'BANNER_NOT_FOUND');
  banner.deletedAt = new Date(); banner.deletedBy = adminId; banner.isActive = false;
  bannerHistory(banner, 'deleted', adminId, 'Banner soft deleted.');
  await banner.save();
  return { id: String(banner._id), deletedAt: banner.deletedAt };
}

function couponStatus(coupon, now) {
  if (!coupon.isActive) return 'inactive';
  if (coupon.startsAt > now) return 'scheduled';
  if (coupon.expiresAt <= now) return 'expired';
  return 'active';
}
function couponDto(coupon) {
  return { id: String(coupon._id), code: coupon.code, description: coupon.description, currency: coupon.currency,
    discountType: coupon.discountType, discountValue: coupon.discountValue,
    minimumOrderMinorUnits: coupon.minimumOrderMinorUnits, maximumDiscountMinorUnits: coupon.maximumDiscountMinorUnits,
    usageLimit: coupon.usageLimit, usageCount: coupon.usageCount, startsAt: coupon.startsAt, expiresAt: coupon.expiresAt,
    isActive: coupon.isActive, status: couponStatus(coupon, new Date()), createdBy: coupon.createdBy,
    updatedBy: coupon.updatedBy, disabledBy: coupon.disabledBy, disabledAt: coupon.disabledAt,
    changeHistory: coupon.changeHistory, createdAt: coupon.createdAt, updatedAt: coupon.updatedAt };
}
async function listCoupons(query) {
  const filter = {};
  if (query.discountType) filter.discountType = query.discountType;
  if (query.q) filter.$or = [{ code: new RegExp(escapeRegex(query.q), 'i') }, { description: new RegExp(escapeRegex(query.q), 'i') }];
  const now = new Date();
  if (query.status === 'active') Object.assign(filter, { isActive: true, startsAt: { $lte: now }, expiresAt: { $gt: now } });
  if (query.status === 'inactive') filter.isActive = false;
  if (query.status === 'scheduled') Object.assign(filter, { isActive: true, startsAt: { $gt: now } });
  if (query.status === 'expired') Object.assign(filter, { expiresAt: { $lte: now } });
  const sort = query.sort === 'oldest' ? { createdAt: 1 } : query.sort === 'expires_soon' ? { expiresAt: 1, createdAt: -1 } : { createdAt: -1 };
  const [items, total] = await Promise.all([Coupon.find(filter).sort(sort).skip((query.page - 1) * query.limit).limit(query.limit).lean(), Coupon.countDocuments(filter)]);
  return paginate(items.map(couponDto), total, query.page, query.limit);
}
async function getCoupon(couponId) {
  const coupon = await Coupon.findById(couponId).lean();
  if (!coupon) notFound('Coupon not found.', 'COUPON_NOT_FOUND');
  return couponDto(coupon);
}
function couponHistory(coupon, action, actorId, summary) {
  appendHistory(coupon.changeHistory, { action, changedBy: actorId, changedAt: new Date(), summary });
}
function verifyCouponBusinessRules(fields) {
  if (fields.discountType === 'percent' && fields.discountValue > 10000) throw new ApiError(400, 'Percentage discounts cannot exceed 10000 basis points.', [{ field: 'body.discountValue' }], 'INVALID_DISCOUNT');
  if (fields.expiresAt <= fields.startsAt) throw new ApiError(400, 'Expiry must be later than the start time.', [{ field: 'body.expiresAt' }], 'INVALID_COUPON_DATES');
}
function duplicateCoupon(error) {
  if (error?.code === 11000) throw new ApiError(409, 'A coupon with this code already exists.', [{ field: 'body.code' }], 'COUPON_CODE_EXISTS');
  throw error;
}
async function createCoupon(input, adminId) {
  verifyCouponBusinessRules(input);
  const coupon = new Coupon({ ...input, isActive: true, usageCount: 0, createdBy: adminId,
    changeHistory: [{ action: 'created', changedBy: adminId, summary: 'Coupon created.' }] });
  try { await coupon.save(); } catch (error) { duplicateCoupon(error); }
  await createBroadcastNotification('all_users', { type: 'coupon_created', title: 'New coupon available',
    message: `${coupon.code} is now available.`, link: '/coupons', data: { couponId: String(coupon._id), code: coupon.code },
  });
  return couponDto(coupon);
}
async function updateCoupon(couponId, input, adminId) {
  const coupon = await Coupon.findById(couponId);
  if (!coupon) notFound('Coupon not found.', 'COUPON_NOT_FOUND');
  const merged = { ...coupon.toObject(), ...input };
  verifyCouponBusinessRules(merged);
  for (const [key, value] of Object.entries(input)) coupon[key] = value;
  coupon.updatedBy = adminId;
  couponHistory(coupon, 'updated', adminId, `Updated fields: ${Object.keys(input).join(', ')}.`);
  try { await coupon.save(); } catch (error) { duplicateCoupon(error); }
  return couponDto(coupon);
}
async function disableCoupon(couponId, adminId) {
  const coupon = await Coupon.findById(couponId);
  if (!coupon) notFound('Coupon not found.', 'COUPON_NOT_FOUND');
  if (!coupon.isActive) conflict('Coupon is already disabled.', 'COUPON_ALREADY_DISABLED');
  const changedAt = new Date(); coupon.isActive = false; coupon.disabledBy = adminId; coupon.disabledAt = changedAt; coupon.updatedBy = adminId;
  couponHistory(coupon, 'disabled', adminId, 'Coupon disabled.');
  await coupon.save();
  return couponDto(coupon);
}
async function getCouponUsage(couponId) {
  const coupon = await Coupon.findById(couponId).select('code currency usageCount usageLimit').lean();
  if (!coupon) notFound('Coupon not found.', 'COUPON_NOT_FOUND');
  const usage = await Order.aggregate([
    { $match: { couponCode: coupon.code, ...ACTIVE_PAID_ORDER } },
    { $group: { _id: '$currency', count: { $sum: 1 }, couponDiscountMinorUnits: { $sum: { $ifNull: ['$couponDiscountMinorUnits', '$discountTotalMinorUnits'] } } } },
    { $sort: { _id: 1 } },
  ]);
  return { code: coupon.code, recordedUsageCount: coupon.usageCount, usageLimit: coupon.usageLimit,
    paidOrderUsage: usage.map(({ _id, ...rest }) => ({ currency: _id, ...rest })) };
}

async function listAdminProducts(query) {
  const filter = { deletedAt: null };
  if (query.status) filter.approvalStatus = query.status;
  if (query.q) filter.$text = { $search: query.q };
  const direction = query.sort === 'oldest' ? 1 : -1;
  const [items, total] = await Promise.all([
    Product.find(filter).select('name slug seller category subcategory brand status approvalStatus rejectionReason reviewedBy reviewedAt createdAt updatedAt isPublished').sort({ createdAt: direction, _id: direction }).skip((query.page - 1) * query.limit).limit(query.limit).populate('seller', 'storeName slug').lean(),
    Product.countDocuments(filter),
  ]);
  return paginate(items.map((item) => ({ ...item, id: String(item._id), _id: undefined })), total, query.page, query.limit);
}
async function removeProduct(productId, adminId, reason) {
  const product = await Product.findOne({ _id: productId, deletedAt: null });
  if (!product) notFound('Product not found.', 'PRODUCT_NOT_FOUND');
  product.deletedAt = new Date(); product.deletedBy = adminId; product.status = 'archived'; product.isPublished = false;
  const fromStatus = product.approvalStatus;
  const removedAt = new Date();
  product.approvalStatus = 'suspended';
  product.reviewedBy = adminId;
  product.reviewedAt = removedAt;
  product.approvalHistory.push({ fromStatus, toStatus: 'suspended', changedBy: adminId, changedAt: removedAt, reason });
  if (product.approvalHistory.length > HISTORY_LIMIT) product.approvalHistory.splice(0, product.approvalHistory.length - HISTORY_LIMIT);
  await product.save();
  return { id: String(product._id), deletedAt: product.deletedAt, status: product.status, approvalStatus: product.approvalStatus };
}

module.exports = {
  getDashboardAnalytics, listSellers, getSeller, changeSellerStatus, listUsers, changeUserStatus,
  listAdminProducts, removeProduct, listBanners, getBanner, createBanner, updateBanner, setBannerActive, deleteBanner,
  listCoupons, getCoupon, createCoupon, updateCoupon, disableCoupon, getCouponUsage,
};
