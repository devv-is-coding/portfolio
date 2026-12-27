"use client";

import { Component, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  /** Shown instead: a notice, or null for something optional. */
  fallback: ReactNode;
};
type State = { failed: boolean };

/**
 * An error boundary for the parts of a page: when the API fails for one, the rest of the page
 * still shows. A plain React boundary instead of next/error's catchError (about 10 KB more on
 * every page): these parts never redirect or call notFound(), the cases catchError adds.
 */
export class SectionErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
