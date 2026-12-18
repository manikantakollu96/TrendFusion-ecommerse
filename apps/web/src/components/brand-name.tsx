type BrandNameProps = {
  inverse?: boolean;
  size?: 'sm' | 'md' | 'lg';
  largeHeader?: boolean;
};

const sizes = {
  sm: 'text-base',
  md: 'text-base sm:text-xl',
  lg: 'text-xl sm:text-2xl',
};

export function BrandName({ inverse = false, size = 'md', largeHeader = false }: BrandNameProps) {
  const sizeClass = largeHeader ? 'text-[13px] sm:text-xl lg:text-2xl' : sizes[size];
  return <span className={`whitespace-nowrap font-sans font-bold leading-none tracking-[-.035em] ${sizeClass} ${inverse ? 'text-primary-foreground' : 'text-primary'}`}>TrendFusion</span>;
}
