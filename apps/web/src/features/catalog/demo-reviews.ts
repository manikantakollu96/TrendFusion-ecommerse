import type { Product } from './catalog.types';
import { getSampleRating } from './sample-rating';

export interface DemoReview {
  id: string;
  rating: number;
  title: string;
  body: string;
  user: { name: string };
  demo: true;
}

const reviewerNames = [
  'Aarav Mehta', 'Maya Kapoor', 'Ishaan Rao', 'Anaya Shah', 'Kabir Nair', 'Diya Menon',
  'Rohan Das', 'Tara Iyer', 'Neel Joshi', 'Sana Khan', 'Vivaan Bose', 'Aditi Roy',
  'Arjun Pillai', 'Meera Sethi', 'Reyansh Gupta', 'Nisha Verma', 'Dev Malhotra', 'Kiara Dutta',
];

const reviewTitles = [
  'A lovely addition',
  'Easy to style',
  'Nice finish and feel',
  'Just what I wanted',
  'A versatile pick',
  'Good everyday style',
];

const materialNames = ['cotton', 'linen', 'denim', 'wool', 'silk', 'viscose', 'rayon', 'polyester', 'leather', 'knit', 'fleece', 'georgette', 'chiffon', 'velvet'];
const styleNames = ['formal', 'casual', 'party', 'traditional', 'sporty', 'relaxed', 'classic', 'oversized', 'slim fit', 'winter', 'summer', 'everyday'];
const featureNames = ['breathable', 'lightweight', 'soft', 'stretch', 'textured', 'lined', 'embroidered', 'printed', 'woven', 'comfortable'];

function findTerm(source: string, terms: string[], fallback: string): string {
  return terms.find((term) => source.includes(term)) || fallback;
}

function productHash(id: string): number {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = Math.imul(31, hash) + id.charCodeAt(index) | 0;
  }
  return Math.abs(hash);
}

export function createDemoReviews(product: Product): DemoReview[] {
  const hash = productHash(product.id);
  const rating = getSampleRating(product.id);
  const fiveStarCount = Math.round((rating - 4) * 6);
  const details = `${product.name} ${product.brand} ${product.category?.name || ''} ${product.subcategory?.name || ''} ${product.description}`.toLowerCase();
  const category = (product.subcategory?.name || product.category?.name || `${product.audience.toLowerCase()} styles`).toLowerCase();
  const material = findTerm(details, materialNames, 'fabric');
  const style = findTerm(details, styleNames, 'everyday');
  const feature = findTerm(details, featureNames, 'comfortable');
  const color = product.variants.find((variant) => variant.color.trim())?.color.trim();
  const colorPhrase = color ? `${color.toLowerCase()} color` : 'overall finish';
  const bodies = [
    `The ${product.name} feels like a thoughtful pick in ${category}. I like the ${style} look and the ${material} detail; it should be easy to work into an outfit.`,
    `I was drawn to the ${colorPhrase} and the ${style} design. It gives this ${category} piece a polished look without feeling overdone.`,
    `The overall finish looks neat, and the ${material} has a ${feature} feel. I can see this working well for everyday plans.`,
    `Nice balance of comfort and style. The ${product.name} has a ${style} feel and seems easy to pair with other wardrobe pieces.`,
    `The ${feature} detail stood out to me. The cut and the ${material} make this a pleasant option for the ${category} collection.`,
    `A versatile ${category} choice with a clean ${style} look. I like how the ${colorPhrase} keeps the design easy to style.`,
  ];

  return reviewTitles.map((title, index) => ({
    id: `${product.id}-demo-review-${index + 1}`,
    rating: ((index + hash) % 6) < fiveStarCount ? 5 : 4,
    title,
    body: bodies[index],
    user: { name: reviewerNames[(hash + index * 5) % reviewerNames.length] },
    demo: true,
  }));
}
