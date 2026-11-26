import { Component, ErrorInfo, ReactNode } from 'react';
import { RefreshCw, Home, ShieldAlert } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ForensiX Diagnostic Error Boundary caught error:', error, errorInfo);
    this.setState({ error, errorInfo });
  }

  private handleReload = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.reload();
  };

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[400px] flex items-center justify-center p-6 bg-[#1A1A1A]">
          <div className="max-w-xl w-full bg-[#252525] border border-[#545454] rounded p-6 shadow-2xl flex flex-col gap-4 text-[#CFCFCF]">
            <div className="flex items-center gap-3 border-b border-[#545454] pb-3">
              <div className="w-9 h-9 rounded bg-[#1A1A1A] border border-[#545454] flex items-center justify-center text-[#EF4444]">
                <ShieldAlert className="w-5 h-5 text-[#EF4444]" />
              </div>
              <div>
                <h2 className="font-headline text-sm font-bold text-[#CFCFCF]">
                  {this.props.fallbackTitle || 'Forensic Module Execution Interrupted'}
                </h2>
                <p className="font-mono text-[11px] text-[#7D7D7D]">
                  Handled runtime diagnostic boundary · Evidence data preserved
                </p>
              </div>
            </div>

            <div className="p-3 bg-[#1A1A1A] border border-[#545454] rounded font-mono text-xs text-[#7D7D7D] overflow-x-auto max-h-36">
              <span className="text-[#EF4444] font-bold block mb-1">
                {this.state.error?.name}: {this.state.error?.message}
              </span>
              {this.state.errorInfo?.componentStack && (
                <pre className="text-[10px] text-[#7D7D7D] whitespace-pre-wrap">
                  {this.state.errorInfo.componentStack.slice(0, 500)}
                </pre>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#1A1A1A] hover:bg-[#545454] border border-[#545454] text-xs font-medium text-[#CFCFCF] transition-colors cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Return to Dashboard</span>
              </button>

              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded bg-[#545454] hover:bg-[#7D7D7D] text-[#CFCFCF] hover:text-[#1A1A1A] border border-[#7D7D7D] text-xs font-semibold transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload Module</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
