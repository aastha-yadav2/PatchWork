import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

/**
 * Fail-safe boundary so an unexpected render exception never leaves a silent black screen.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error instanceof Error ? error.message : 'Unexpected grid rendering error.',
    };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('PATCHWORK render boundary caught error:', error, info);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: null });
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-screen w-full items-center justify-center bg-[#070b13] p-4 text-slate-100"
        >
          <div className="w-full max-w-sm rounded-2xl border border-orange-500/60 bg-[#0b1421] p-6 text-center font-mono shadow-2xl">
            <span className="text-xs font-bold tracking-widest text-orange-400">
              SECTOR LINK INTERRUPTED
            </span>
            <h1 className="mt-1 text-lg font-black text-white">
              UNABLE TO RENDER GRID
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {this.state.errorMessage ?? 'A rendering error occurred.'}
            </p>
            <button
              type="button"
              onClick={this.handleRetry}
              className="mt-4 w-full cursor-pointer rounded-lg border border-[#00e5ff]/60 bg-cyan-950/80 px-4 py-2.5 text-xs font-bold tracking-wider text-[#00e5ff] transition-colors hover:bg-cyan-900/80"
            >
              RETRY CONNECTION
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
