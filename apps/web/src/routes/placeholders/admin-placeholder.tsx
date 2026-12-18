import { useMatches } from 'react-router';
import { RoutePlaceholder } from '@/components/route-placeholder';

export function Component() {
  const matches = useMatches();
  const title = (matches.at(-1)?.handle as { title?: string } | undefined)?.title || 'Admin route';
  return <RoutePlaceholder title={title} audience="Administrator route placeholder." />;
}
