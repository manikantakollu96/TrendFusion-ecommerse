import type { ComponentProps } from 'react';
import { publicImageUrl } from '@/lib/public-image-url';

type CloudinaryImageProps = Omit<ComponentProps<'img'>, 'src'> & {
  src?: string | null;
};

export function CloudinaryImage({ src, ...props }: CloudinaryImageProps) {
  return <img {...props} src={publicImageUrl(src)} />;
}
