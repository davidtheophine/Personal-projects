import "@testing-library/jest-dom/vitest"

// jsdom doesn't implement ResizeObserver; stub it for components that observe.
class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
if (typeof globalThis.ResizeObserver === "undefined") {
  Reflect.set(globalThis, "ResizeObserver", ResizeObserverStub)
}
