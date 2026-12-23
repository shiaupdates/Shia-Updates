import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button, Card, Heading, Icon, Text } from './ui';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  private handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-bg text-text-primary flex items-center justify-center p-4">
          <Card className="max-w-md w-full text-center space-y-4">
            <div className="flex justify-center">
              <Icon icon={AlertTriangle} box boxTone="danger" />
            </div>
            <div className="space-y-1.5">
              <Heading level={1} tone="primary">
                Something went wrong
              </Heading>
              <Text variant="body" tone="muted">
                We encountered a temporary issue loading this view. Please refresh to continue.
              </Text>
            </div>
            <Button variant="primary" icon={RefreshCw} onClick={this.handleReload}>
              Reload App
            </Button>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
