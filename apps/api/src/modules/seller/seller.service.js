const { SellerProfile, Product, Order } = require('../../database/models');
const { ApiError } = require('../../utils/api-error');

const PAID_ORDER_FILTER = {
  paymentStatus: 'paid',
  status: { $nin: ['CANCELLED', 'cancelled', 'refunded', 'REFUNDED'] },
};

function slugify(value) {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100);
}

function sameAddress(left, right) {
  if (!left || !right) return !left && !right;
  return ['line1', 'line2', 'city', 'state', 'postalCode', 'countryCode']
    .every((key) => String(left[key] || '').trim().toLowerCase() === String(right[key] || '').trim().toLowerCase());
}

function publicProfile(profile) {
  return {
    id: String(profile._id),
    shopName: profile.storeName,
    slug: profile.slug,
    description: profile.description,
    gstNumber: profile.gstNumber || '',
    storeAddress: profile.storeAddress || null,
    shopLogo: profile.logoUrl,
    contactEmail: profile.contactEmail,
    contactPhone: profile.contactPhone,
    approvalStatus: profile.approvalStatus,
    approvalStatusChangedAt: profile.approvalStatusChangedAt,
    approvalStatusChangedBy: profile.approvalStatusChangedBy,
    approvalHistory: (profile.approvalHistory || []).map((entry) => ({
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      changedBy: entry.changedBy ? String(entry.changedBy) : null,
      changedAt: entry.changedAt,
      reason: entry.reason,
    })),
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

async function loadOwnProfile(userId) {
  return SellerProfile.findOne({ user: userId });
}

async function getProfile(profile) {
  return publicProfile(profile);
}

async function getDashboardSummary(profileId, now = new Date()) {
  const profileObjectId = profileId;
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [productRows, ordersCount, revenueRows] = await Promise.all([
    Product.aggregate([
      { $match: { seller: profileObjectId } },
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          activeProducts: {
            $sum: {
              $cond: [{ $and: [{ $eq: ['$approvalStatus', 'approved'] }, { $eq: ['$isPublished', true] }] }, 1, 0],
            },
          },
          pendingProducts: { $sum: { $cond: [{ $in: ['$approvalStatus', ['pending_approval', 'pending']] }, 1, 0] } },
        },
      },
      { $project: { _id: 0, totalProducts: 1, activeProducts: 1, pendingProducts: 1 } },
    ]),
    Order.countDocuments({ 'items.seller': profileObjectId, ...PAID_ORDER_FILTER }),
    Order.aggregate([
      { $match: { 'items.seller': profileObjectId, ...PAID_ORDER_FILTER } },
      { $unwind: '$items' },
      { $match: { 'items.seller': profileObjectId } },
      {
        $group: {
          _id: '$currency',
          lifetimePaidItemSalesMinorUnits: { $sum: '$items.lineTotalMinorUnits' },
          last30DaysPaidItemSalesMinorUnits: {
            $sum: {
              $cond: [{ $gte: ['$createdAt', thirtyDaysAgo] }, '$items.lineTotalMinorUnits', 0],
            },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const productCounts = productRows[0] || { totalProducts: 0, activeProducts: 0, pendingProducts: 0 };
  return {
    asOf: now,
    products: productCounts,
    ordersCount,
    revenue: {
      basis: 'Paid item line totals, excluding cancelled, fully refunded, and partially refunded orders; excludes tax, shipping, fees, and refunds.',
      last30DaysSince: thirtyDaysAgo,
      byCurrency: revenueRows.map((row) => ({
        currency: row._id,
        lifetimePaidItemSalesMinorUnits: row.lifetimePaidItemSalesMinorUnits,
        last30DaysPaidItemSalesMinorUnits: row.last30DaysPaidItemSalesMinorUnits,
      })),
    },
  };
}

async function updateProfile(profile, actorId, changes) {
  const criticalChanges = [];
  if (changes.shopName !== undefined && changes.shopName !== profile.storeName) criticalChanges.push('shopName');

  const nextGstNumber = changes.gstNumber === undefined
    ? profile.gstNumber
    : (changes.gstNumber || undefined);
  if (changes.gstNumber !== undefined && (nextGstNumber || '') !== (profile.gstNumber || '')) criticalChanges.push('gstNumber');

  if (changes.storeAddress !== undefined && !sameAddress(profile.storeAddress, changes.storeAddress)) {
    criticalChanges.push('storeAddress');
  }

  if (changes.shopName !== undefined) {
    const slug = slugify(changes.shopName);
    if (!slug) throw new ApiError(400, 'Shop name must contain letters or numbers.', [{ field: 'body.shopName' }], 'INVALID_SHOP_NAME');
    profile.storeName = changes.shopName;
    profile.slug = slug;
  }
  if (changes.gstNumber !== undefined) profile.gstNumber = nextGstNumber;
  if (changes.storeAddress !== undefined) profile.storeAddress = changes.storeAddress || undefined;
  if (changes.contactEmail !== undefined) profile.contactEmail = changes.contactEmail;
  if (changes.contactPhone !== undefined) profile.contactPhone = changes.contactPhone;

  if (criticalChanges.length && profile.approvalStatus === 'approved') {
    profile.approvalStatus = 'pending_reapproval';
    profile.approvalStatusChangedBy = actorId;
    profile.approvalStatusChangedAt = new Date();
    profile.approvalHistory.push({
      fromStatus: 'approved',
      toStatus: 'pending_reapproval',
      changedBy: actorId,
      changedAt: profile.approvalStatusChangedAt,
      reason: `Seller changed critical profile fields: ${criticalChanges.join(', ')}.`,
    });
    if (profile.approvalHistory.length > 50) profile.approvalHistory.splice(0, profile.approvalHistory.length - 50);
  }

  await profile.save();
  return publicProfile(profile);
}

async function updateShopLogo(profile, logoUrl) {
  profile.logoUrl = logoUrl;
  await profile.save();
  return publicProfile(profile);
}

module.exports = {
  loadOwnProfile,
  getProfile,
  getDashboardSummary,
  updateProfile,
  updateShopLogo,
};
