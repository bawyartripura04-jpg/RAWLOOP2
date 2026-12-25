import React from 'react';
import { RawLoopLogo } from './RawLoopLogo';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(message) as { error?: string; operationType?: string; path?: string };
      if (parsed.error) {
        message = `${parsed.error}${parsed.path ? ` (${parsed.operationType ?? 'op'} on ${parsed.path})` : ''}`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F3] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-[#D8E2D4] rounded-xl p-8 text-center">
            <div className="flex justify-center mb-5">
              <RawLoopLogo size="lg" />
            </div>
            <h2 className="text-xl font-bold text-[#174C32] mb-2">Something interrupted RawLoop</h2>
            <p className="text-sm text-[#20372A]/80 mb-6 break-words">{this.state.message}</p>
            <button
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="px-5 py-2.5 bg-[#174C32] text-white text-sm font-semibold rounded-lg hover:bg-[#064B2F] transition-colors"
            >
              Reload application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
