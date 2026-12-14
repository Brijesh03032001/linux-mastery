// Shared test setup. Component tests opt into jsdom with a file-level
// `// @vitest-environment jsdom` comment so pure logic tests stay fast.
import 'fake-indexeddb/auto'

// jsdom has no ResizeObserver; Radix sliders and xterm measure themselves with it.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}
