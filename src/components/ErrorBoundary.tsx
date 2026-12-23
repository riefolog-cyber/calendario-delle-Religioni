import React from 'react';
import { RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  declare readonly props: Readonly<ErrorBoundaryProps>;
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('[EduReligioni] Errore imprevisto interfaccia:', error);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface rounded-xl border border-hairline p-8 text-center space-y-4">
            <p className="text-xs font-semibold text-accent">EduReligioni</p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
              Si è verificato un imprevisto
            </h1>
            <p className="text-sm text-ink-secondary leading-relaxed">
              I tuoi appunti e progressi salvati sono al sicuro. Ricarica la pagina per riprendere
              la consultazione dell’almanacco.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-accent-solid hover:bg-accent-solid-hover text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Ricarica applicazione</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
