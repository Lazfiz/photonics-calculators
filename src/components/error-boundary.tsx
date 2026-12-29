"use client";

import { Component, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
  /** What failed, as the message's subject: "This calculator", "The chart “Loss”". */
  what: string;
  className?: string;
  /** A new value (the chart's data) gives the children a new chance after an error, but not after a failed load. */
  resetKey?: unknown;
}

interface ErrorBoundaryState {
  error: Error | null;
  offline?: boolean;
}

/** Says in place of its children what failed, with a button that tries again. */
export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError = (error: Error) => ({ error });

  componentDidUpdate(previous: ErrorBoundaryProps) {
    if (this.state.error && previous.resetKey !== this.props.resetKey && !this.isLoadError()) this.setState({ error: null });
  }

  /** A script file loaded on demand didn't arrive. */
  isLoadError = () => this.state.error?.name === "ChunkLoadError";

  // The bundler remembers a failed file, so importing it again fails at once: only a reload fetches it (and finds the new
  // file after a release). The inputs are in the URL and survive it. Without a connection the page stays as it is.
  tryAgain = () => {
    if (!this.isLoadError()) this.setState({ error: null });
    else fetch(location.href, { method: "HEAD", cache: "no-store" }).then(() => location.reload(), () => this.setState({ offline: true }));
  };

  render() {
    const { error, offline } = this.state;
    const { children, what, className } = this.props;
    if (!error) return children;
    return (
      <div className={className}>
        <p role="alert" className="text-sm text-signal">
          {what} {this.isLoadError() ? "could not be loaded" : `stopped with an error: ${error.message}`}{offline ? ": no connection." : "."}
        </p>
        <button type="button" onClick={this.tryAgain} className="key mt-3">
          Try again
        </button>
      </div>
    );
  }
}
