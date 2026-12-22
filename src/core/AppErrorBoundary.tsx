import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error('[AppErrorBoundary]', error, info);
    }
  }

  render() {
    if (this.state.hasError) {
      const isZh =
        typeof document !== 'undefined' &&
        document.documentElement.lang.toLowerCase().startsWith('zh');
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] px-6 text-[#111111]">
          <main className="w-full max-w-sm rounded-[24px] bg-white p-8 text-center shadow-[0_12px_36px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.06]">
            <h1 className="text-[20px] font-bold tracking-[-0.02em]">
              {isZh ? '页面暂时无法加载' : 'Something went wrong'}
            </h1>
            <p className="mt-2 text-[14px] leading-relaxed text-[#565656]">
              {isZh
                ? '出现了一点问题，请刷新页面重试。'
                : 'Please reload the page to try again.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex h-10 cursor-pointer items-center justify-center rounded-full bg-[#111111] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#27272A]"
            >
              {isZh ? '刷新页面' : 'Reload'}
            </button>
          </main>
        </div>
      );
    }
    return this.props.children;
  }
}
