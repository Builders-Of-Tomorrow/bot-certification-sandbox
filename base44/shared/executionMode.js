// =============================================================================
// Centralized execution-mode resolution — the single source of truth for
// deciding whether an external side-effect path runs LIVE or in SHADOW.
//
// FAIL CLOSED: unknown/invalid modes throw an error and NEVER default to live.
// Missing mode defaults to 'live' ONLY when the existing architecture requires
// it (workflow triggers and existing user-invoked calls that predate Shadow Mode).
//
// This prevents Shadow Mode from silently falling through into live execution.
// =============================================================================

/**
 * Resolve the execution mode from a request body.
 *
 * @param {object} body       - The parsed request body.
 * @param {string} defaultMode - 'live' (default) or 'shadow'. Use 'live' for
 *                               functions whose existing callers predate Shadow
 *                               Mode and do not pass execution_mode.
 * @returns {'shadow'|'live'}
 * @throws {Error} If execution_mode is present but not 'shadow' or 'live'.
 */
export function resolveExecutionMode(body, defaultMode = 'live') {
  const mode = body?.execution_mode;
  if (mode === undefined || mode === null || mode === '') return defaultMode;
  if (mode === 'shadow' || mode === 'live') return mode;
  const error = new Error(`Invalid execution_mode "${mode}". Must be "shadow" or "live".`);
  error.status = 400;
  throw error;
}

export function isShadow(mode) {
  return mode === 'shadow';
}

export function isLive(mode) {
  return mode === 'live';
}