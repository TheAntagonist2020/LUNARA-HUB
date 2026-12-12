import React from 'react';
import { Button } from './Button';
import { EmptyState } from './EmptyState';

// ErrorBoundary: when a screen throws, the rest of the Hub keeps working.
// It shows the real error text, not a blank page.

export interface ErrorBoundaryProps {
  /** Names the part that failed: "The Journal". */
  name: string;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  // This repo has no React type package, so the inherited members are declared here.
  declare props: ErrorBoundaryProps;
  declare setState: (state: Partial<ErrorBoundaryState>) => void;
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error(`[hub] ${this.props.name} failed to render:`, error);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <EmptyState
        tone="error"
        label="Error"
        title={`${this.props.name} stopped working.`}
        action={
          <>
            <Button variant="outline" onClick={() => this.setState({ error: null })}>
              Try again
            </Button>
            <Button variant="plain" onClick={() => window.location.reload()}>
              Reload the Hub
            </Button>
          </>
        }
      >
        <p>The other screens still work. The error was:</p>
        <p>
          <code className="t-code text-bad break-words">{error.message || String(error)}</code>
        </p>
      </EmptyState>
    );
  }
}
