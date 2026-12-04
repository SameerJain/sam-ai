// Per-key fixed-window limiter. Lives in one serverless instance, so it
// stops casual abuse only; a global cap needs shared storage.
export function rateLimiter(max, windowMs) {
  const hits = new Map();
  return function limited(key) {
    const now = Date.now();
    let h = hits.get(key);
    if (!h || now >= h.reset) hits.set(key, (h = { count: 0, reset: now + windowMs }));
    h.count++;
    // Keep the map from growing with one-shot visitors on a long-lived instance.
    if (hits.size > 5000) for (const [k, v] of hits) if (now >= v.reset) hits.delete(k);
    return h.count > max;
  };
}
