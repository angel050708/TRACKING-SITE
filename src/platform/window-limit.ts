const MAX_KEYS = 10_000;

/** Counts calls per key in fixed windows, in memory: cheap enough to run on every request. */
export function windowLimit(max: number, windowMs: number) {
  let counts = new Map<string, number>();
  let window = 0;
  return (key: string, now = Date.now()): boolean => {
    const current = Math.floor(now / windowMs);
    if (current !== window || counts.size > MAX_KEYS) {
      counts = new Map();
      window = current;
    }
    const count = (counts.get(key) ?? 0) + 1;
    counts.set(key, count);
    return count <= max;
  };
}
