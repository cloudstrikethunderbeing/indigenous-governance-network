/// <reference types="vite/client" />

/**
 * Build-time constants injected by `vite.config.js` via `define`. The frontend
 * build identifier is derived from the frontend source at build time, so it
 * changes whenever the source changes; the build time records when it was
 * produced.
 */
declare const __FRONTEND_BUILD_ID__: string;
declare const __FRONTEND_BUILD_TIME__: string;
