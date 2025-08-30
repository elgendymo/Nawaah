'use client';

import React from 'react';
import { log } from '@/lib/log';

interface State {
  hasError: boolean;
  traceId?: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    const traceId = self.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
    log.error(error.message, { traceId, meta: { stack: error.stack } });
    this.setState({ traceId });
  }

  private handleRetry = () => {
    this.setState({ hasError: false, traceId: undefined });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 text-center">
          <h2 className="text-lg font-semibold mb-2">Something went wrong.</h2>
          <p className="text-sm mb-4">Please try again.</p>
          <button className="btn" onClick={this.handleRetry}>Retry</button>
          {this.state.traceId && (
            <p className="mt-2 text-xs text-gray-500">Trace: {this.state.traceId}</p>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}
