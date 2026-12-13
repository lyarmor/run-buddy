import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  onResetHome?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || '页面渲染发生意外异常',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('RunBuddy ErrorBoundary caught:', error, info);
  }

  private handleGoHome = () => {
    this.setState({ hasError: false, message: '' });
    if (this.props.onResetHome) {
      this.props.onResetHome();
    } else if (typeof window !== 'undefined') {
      window.location.hash = '#/run';
    }
  };

  private handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md items-center px-4">
        <div className="w-full rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-900/5 space-y-4 dark:bg-slate-900 dark:ring-slate-800">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              页面加载遇到了一点小问题
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              本地保存的跑步数据与设置均安全无恙，可尝试回到首页或刷新页面。
            </p>
            {this.state.message && (
              <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-400 break-words dark:bg-slate-800">
                {this.state.message}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={this.handleGoHome}
              className="rounded-2xl bg-[#2563EB] py-3 text-xs font-bold text-white active:scale-[0.98]"
            >
              回到首页
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-slate-100 py-3 text-xs font-semibold text-slate-700 active:scale-[0.98] dark:bg-slate-800 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>刷新页面</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
