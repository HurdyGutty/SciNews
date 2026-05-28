import { Component, type ErrorInfo, type ReactNode } from 'react';

type ErrorBoundaryProps = {
    children: ReactNode;
};

type ErrorBoundaryState = {
    error: Error | null;
};

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    state: ErrorBoundaryState = { error: null };

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { error };
    }

    componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error('Unhandled UI error', error, errorInfo);
    }

    render() {
        if (this.state.error) {
            return (
                <div className="min-h-screen bg-slate-950 px-6 py-10 text-slate-100">
                    <section className="mx-auto max-w-2xl rounded-2xl border border-red-900 bg-red-950/40 p-6">
                        <h1 className="text-2xl font-bold text-red-100">Something went wrong</h1>
                        <p className="mt-3 text-sm text-red-100/80">
                            The SciNews interface hit an unexpected error. Refresh the page or return later.
                        </p>
                        <pre className="mt-4 overflow-auto rounded-lg bg-slate-950 p-3 text-xs text-red-100/80">
                            {this.state.error.message}
                        </pre>
                    </section>
                </div>
            );
        }

        return this.props.children;
    }
}