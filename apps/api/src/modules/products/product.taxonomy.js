const { Category } = require('../../database/models');

const PRODUCT_TAXONOMY = {
  MEN: ['Shirts', 'T-Shirts', 'Jeans', 'Trousers', 'Shorts', 'Inner Wear', 'Jackets', 'Hoodies'],
  WOMEN: ['Sarees', 'Kurtis', 'Dresses', 'Gowns', 'Tops', 'Jeans', 'Leggings', 'Palazzos', 'Handbags'],
  KIDS: ['Shirts', 'T-Shirts', 'Jeans', 'Shorts', 'Frocks', 'Dresses', 'School Wear', 'Ethnic Wear', 'Jackets'],
};

function slugPart(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function ensureProductTaxonomy() {
  const categories = [];
  for (const [audience, names] of Object.entries(PRODUCT_TAXONOMY)) {
    const root = await Category.findOneAndUpdate(
      { slug: audience.toLowerCase() },
      { $set: { name: audience[0] + audience.slice(1).toLowerCase(), slug: audience.toLowerCase(), parent: null, audience, isActive: true } },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
    );
    categories.push(root);

    for (const name of names) {
      const slug = `${audience.toLowerCase()}-${slugPart(name)}`;
      const child = await Category.findOneAndUpdate(
        { slug },
        { $set: { name, slug, parent: root._id, audience, isActive: true } },
        { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
      );
      categories.push(child);
    }
  }
  return categories;
}

module.exports = { PRODUCT_TAXONOMY, ensureProductTaxonomy };
