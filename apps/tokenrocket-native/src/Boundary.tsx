import { Component, type ReactNode } from 'react';
import { Button, H1, P, Screen } from './ui';

// A screen that fails to draw shows this instead of closing the app. `name` changes with the page, so another page starts clean.
export class Boundary extends Component<{ name: string; children: ReactNode }, { failed: string | null }> {
  state = { failed: null as string | null };
  static getDerivedStateFromError() { return { failed: '' }; }
  componentDidCatch() { this.setState({ failed: this.props.name }); }
  componentDidUpdate(prev: { name: string }) { if (prev.name !== this.props.name && this.state.failed !== null) this.setState({ failed: null }); }
  render() {
    if (this.state.failed === null) return this.props.children;
    return (
      <Screen>
        <H1>This page did not open</H1>
        <P quiet>Something in it went wrong on this phone. Try again. If it happens again, update the app in the store.</P>
        <Button title="Try again" onPress={() => this.setState({ failed: null })} />
      </Screen>
    );
  }
}
