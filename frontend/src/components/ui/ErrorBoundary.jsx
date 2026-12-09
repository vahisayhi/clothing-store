// Last line of defence: if a component crashes while rendering, show a message instead of a blank page.
import { Component } from 'react';
import ErrorState from './ErrorState.jsx';

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error('Unexpected UI error:', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <ErrorState
        fullPage
        title="This page could not be displayed"
        message="An unexpected error occurred. Reloading usually fixes it."
        retryLabel="Reload page"
        onRetry={() => window.location.reload()}
      />
    );
  }
}