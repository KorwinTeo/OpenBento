import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  widgetId: string;
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class WidgetErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Isolated failure — prevents one broken widget from affecting the page
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="widget-surface tone-white flex h-full w-full items-center justify-center p-4 text-center text-[12px] text-[#8A8A8A]">
          Widget unavailable ({this.props.widgetId})
        </div>
      );
    }
    return this.props.children;
  }
}
