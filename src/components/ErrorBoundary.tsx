import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected interface error occurred.',
    };
  }

  handleRecover = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F9FC] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-[#E6E8F0] bg-white p-6 shadow-sm text-center space-y-4">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#DC2626]">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-[#17152D]">
                Something went wrong
              </h1>
              <p className="mt-1.5 text-sm text-[#545670] leading-relaxed">
                {this.state.message}
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={this.handleRecover}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#17152D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#262348] transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Try Again</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-xl border border-[#DCE0EE] bg-white px-4 py-2.5 text-xs font-semibold text-[#17152D] hover:bg-[#F8F9FC] transition-colors"
              >
                Reload Workspace
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
