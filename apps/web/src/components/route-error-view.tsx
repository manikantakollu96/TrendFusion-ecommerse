import { isRouteErrorResponse, useRouteError } from 'react-router';
import { PageError } from './page-error';

export function RouteErrorView() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText || 'Route error'}`
    : 'The requested view could not be loaded.';
  return <PageError title="Unable to open this view" message={message} />;
}
