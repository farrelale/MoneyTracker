import { Component } from 'preact';

interface ErrorBoundaryProps {
  children: any;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div class="error-boundary">
          <div class="error-boundary-content">
            <h2>😕 Terjadi masalah</h2>
            <p>Aplikasi mengalami kesalahan yang tidak terduga.</p>
            {this.state.error && (
              <details class="error-details">
                <summary>Detail error</summary>
                <pre>{this.state.error.toString()}</pre>
              </details>
            )}
            <button class="btn-primary" onClick={this.handleReload}>
              🔄 Muat Ulang
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
