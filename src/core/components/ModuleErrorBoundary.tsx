import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import type { EventBus } from '../contracts/events';

interface Props {
  moduleId: string;
  moduleName: string;
  eventBus: EventBus;
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ModuleErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'خطای پیش‌بینی‌نشده در رندر ماژول',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[ModuleErrorBoundary:${this.props.moduleId}]`, error, info);
    this.props.eventBus.emit('module:error', {
      moduleId: this.props.moduleId,
      message: error.message,
    });
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl border border-danger-border bg-danger-bg p-5 backdrop-blur-md">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger-icon" />
              <div>
                <h3 className="text-sm font-semibold text-danger-ink">
                  خطا در ماژول «{this.props.moduleName}»
                </h3>
                <p className="mt-1 text-xs text-danger-ink/85" dir="ltr">
                  {this.state.errorMessage}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex items-center gap-1.5 rounded-lg border border-danger-border bg-surface px-3 py-1.5 text-xs font-medium text-danger-ink transition hover:bg-danger-bg-hover cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              تلاش مجدد
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
