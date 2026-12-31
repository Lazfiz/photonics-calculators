"use client";

import { Component, type ReactNode } from "react";
import FailureMessage, { isLoadError } from "./failure-message";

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
}

/** Says in place of its children what failed, with a button that tries again. */
export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError = (error: Error) => ({ error });

  componentDidUpdate(previous: ErrorBoundaryProps) {
    if (this.state.error && previous.resetKey !== this.props.resetKey && !isLoadError(this.state.error)) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    const { children, what, className } = this.props;
    if (!error) return children;
    return <FailureMessage what={what} error={error} retry={() => this.setState({ error: null })} className={className} />;
  }
}
