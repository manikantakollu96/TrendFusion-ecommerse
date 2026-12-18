export function apiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: { message?: string; errors?: Array<{ field?: string; message?: string; code?: string }> } }).data;
    const details = (data?.errors ?? []).filter((item) => item.field && item.message);
    if (details.length) return details.map(({ field, message }) => `${field}: ${message}`).join(' · ');
    return data?.message || data?.errors?.find((item) => item.message)?.message || fallback;
  }
  return fallback;
}

export function logApiValidationErrors(error: unknown) {
  if (!error || typeof error !== 'object' || !('data' in error)) return;
  const data = (error as { data?: { errors?: Array<{ field?: string; message?: string; code?: string }> } }).data;
  const details = (data?.errors ?? []).filter((item) => item.field && item.message);
  if (details.length) console.error('API validation errors:', details);
}
