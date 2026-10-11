import React from "react";

// Catches render errors in the wrapped subtree so a single throwing
// component shows a readable error instead of a blank white screen.
// Without this, any uncaught render error unmounts the entire app.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Surface the stack in the console for diagnosis.
    console.error("[ErrorBoundary] render error:", error, info);
  }

  handleReload = () => {
    this.setState({ error: null });
    window.location.reload();
  };

  render() {
    if (this.state.error) {
      return (
        <div role="alert" className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="font-heading text-sm font-semibold text-alert">
            This screen hit an error.
          </p>
          <p className="max-w-md text-xs text-muted-foreground">
            {String(this.state.error?.message || this.state.error || "Unknown render error.")}
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-1 rounded-md border border-gold bg-gold px-4 py-2 text-xs font-semibold text-black"
          >
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}