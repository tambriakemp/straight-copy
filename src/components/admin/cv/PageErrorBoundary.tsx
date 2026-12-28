// One page failing should cost you that page, not the app.
//
// Without a boundary, a render-time exception anywhere under the router
// unmounts the whole tree: the nav goes, the page goes, and what is left
// is a white screen or the host's own "the app encountered an error"
// overlay — which tells you something broke and nothing about what.
//
// This catches it, keeps the admin shell, and prints the message. The
// message matters more than it looks: on this project the usual cause is
// a migration that has not been run yet, and "relation task_field_defs
// does not exist" answers that in one line.

import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  /** Named in the message, so the page says which page it was. */
  what?: string;
}

interface State {
  error: Error | null;
}

export default class PageErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack?: string }) {
    // Still logged, because the stack is worth having in the console even
    // when the message on screen is enough to act on.
    console.error("Page failed to render", error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="cv-mt">
        <h1 className="cv-mt__title">
          {this.props.what ? `${this.props.what} could not load` : "This page could not load"}
        </h1>
        <p className="cv-mt__hint" style={{ marginTop: 10 }}>
          {error.message || "Something threw while rendering."}
        </p>
        <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
          <button type="button" className="cv-dash__range" onClick={() => this.setState({ error: null })}>
            Try again
          </button>
          <button type="button" className="cv-dash__range" onClick={() => window.history.back()}>
            Go back
          </button>
        </div>
      </div>
    );
  }
}
