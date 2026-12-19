const globalForHints = globalThis as unknown as { hintCache?: Map<string, string> };

export const hintCache = globalForHints.hintCache ?? new Map<string, string>();
if (!globalForHints.hintCache) globalForHints.hintCache = hintCache;
