const apiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL?.trim()
  || (import.meta.env.DEV ? 'http://localhost:4000/api/v1' : '/api/v1')
).replace(/\/+$/, '');

export function publicImageUrl(url: string | null | undefined): string {
  if (!url) return '';

  try {
    const imageUrl = new URL(url);
    if (imageUrl.protocol === 'https:' && imageUrl.hostname === 'res.cloudinary.com') {
      return `${apiBaseUrl}/media/cloudinary?url=${encodeURIComponent(imageUrl.toString())}`;
    }
  } catch {
    return url;
  }

  return url;
}
