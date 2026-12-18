export function getSampleRating(productId: string): number {
  let hash = 0;
  for (let index = 0; index < productId.length; index += 1) {
    hash = Math.imul(31, hash) + productId.charCodeAt(index) | 0;
  }
  return 4 + (Math.abs(hash) % 11) / 10;
}
