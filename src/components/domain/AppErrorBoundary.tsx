import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type AppErrorBoundaryProps = {
  children: ReactNode;
  resetKey?: string;
};

type AppErrorBoundaryState = {
  error: Error | null;
};

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("UI boundary caught an error", error, info);
  }

  componentDidUpdate(prevProps: AppErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="grid min-h-[calc(100svh-112px)] place-items-center px-4 py-8">
        <section className="nothing-card grid max-w-lg gap-4 p-5 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] text-[var(--accent)]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-[18px] font-bold text-[var(--foreground)]">页面暂时无法显示</h1>
            <p className="mt-2 text-[13px] leading-6 text-[var(--muted)]">
              当前操作触发了一个界面异常，系统已拦截白屏。可以刷新当前视图继续使用。
            </p>
          </div>
          <Button className="mx-auto" onClick={() => this.setState({ error: null })}>
            <RefreshCw className="h-4 w-4" />
            恢复页面
          </Button>
        </section>
      </div>
    );
  }
}
