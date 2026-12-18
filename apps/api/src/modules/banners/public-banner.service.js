const { Banner } = require('../../database/models');

async function listHomeBanners() {
  const now = new Date();
  const banners = await Banner.find({
    placement: 'home_hero',
    isActive: true,
    deletedAt: null,
    startsAt: { $lte: now },
    endsAt: { $gt: now },
  })
    .select('title imageUrl targetUrl sortOrder startsAt endsAt')
    .sort({ sortOrder: 1, _id: 1 })
    .limit(10)
    .lean();

  return {
    items: banners.map((banner) => ({
      id: String(banner._id),
      title: banner.title,
      imageUrl: banner.imageUrl,
      redirectUrl: banner.targetUrl,
      displayOrder: banner.sortOrder,
      startsAt: banner.startsAt,
      endsAt: banner.endsAt,
    })),
  };
}

module.exports = { listHomeBanners };
