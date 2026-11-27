/// <reference types="astro/client" />

interface Window {
  /** Inspection hook for the end-to-end tests: the page's figure, store and grid. */
  __topo?: Record<string, unknown>;
}
