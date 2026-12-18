import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router/dom';
import { store } from './store';
import { router } from '@/routes/router';
import { AuthSessionBootstrap } from './auth-session-bootstrap';
import { AppErrorBoundary } from '@/components/app-error-boundary';
import { AppToaster } from '@/components/app-toaster';
import { ThemeProvider } from '@/providers/theme-provider';

export function AppProviders() {
  return (
    <Provider store={store}>
      <ThemeProvider>
        <AppErrorBoundary>
          <AuthSessionBootstrap />
          <RouterProvider router={router} />
          <AppToaster />
        </AppErrorBoundary>
      </ThemeProvider>
    </Provider>
  );
}
