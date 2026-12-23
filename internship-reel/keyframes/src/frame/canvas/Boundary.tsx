import { Component } from "react"
import type { ReactNode } from "react"

/**
 * Whatever goes wrong on the canvas stays there: the prototype and its frame keep working, and the canvas says so
 * instead of the whole page going blank
 */
export class CanvasBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return <p className="hx-board-failed">The canvas hit a problem. Close it to carry on, or reload the page.</p>
  }
}
