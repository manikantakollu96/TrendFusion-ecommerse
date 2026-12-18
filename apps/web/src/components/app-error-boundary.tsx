import { Component, type ErrorInfo, type ReactNode } from 'react';
import { PageError } from './page-error';

interface Props { children: ReactNode; }
interface State { hasError: boolean; }

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State { return { hasError: true }; }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Replace with the application's redacted telemetry adapter when observability is wired.
    if (import.meta.env.DEV) console.error('Frontend render error', error, info.componentStack);
  }

  render() {
    return this.state.hasError ? <PageError title="This view could not be displayed" /> : this.props.children;
  }
}
