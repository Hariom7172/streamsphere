import { Component } from "react";

export default class Recovery extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="panel mx-auto max-w-lg space-y-5 mt-10" role="alert">
      <h1>Page unavailable</h1>
      <p>Check your connection and reload to get the latest version.</p>
      <button className="btn" onClick={() => window.location.reload()}>Reload page</button>
    </main>;
  }
}
