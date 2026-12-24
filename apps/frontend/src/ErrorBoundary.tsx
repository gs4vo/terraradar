import { Component, ReactNode } from "react";

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="failure">
        <p>Esta tela não abriu. Confira sua conexão.</p>
        <button type="button" onClick={() => location.reload()}>
          Tentar de novo
        </button>
      </main>
    );
  }
}
