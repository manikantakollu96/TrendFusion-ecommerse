import type { Audience } from './catalog.types';

export const KIDS_SIZES = ['2Y', '4Y', '6Y', '8Y', '10Y', '12Y', '14Y'] as const;
export const ADULT_SIZES = ['S', 'M', 'L', 'XL', 'XXL'] as const;
export const ONE_SIZE = 'ONE_SIZE';

const ADULT_SIZE_OPTIONS = [...ADULT_SIZES, ONE_SIZE] as const;
const ALL_SIZE_OPTIONS = [...ADULT_SIZES, ...KIDS_SIZES, ONE_SIZE] as const;

export function getSizeOptions(audience?: Audience | null): readonly string[] {
  if (audience === 'KIDS') return KIDS_SIZES;
  if (audience === 'MEN' || audience === 'WOMEN') return ADULT_SIZE_OPTIONS;
  return ALL_SIZE_OPTIONS;
}
