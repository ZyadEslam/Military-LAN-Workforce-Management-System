function createRateLimiter({ windowMs = 15 * 60 * 1000, maxAttempts = 10 } = {}) {
  const attempts = new Map();

  function cleanup(now) {
    for (const [key, entry] of attempts) {
      if (now - entry.startedAt > windowMs) {
        attempts.delete(key);
      }
    }
  }

  return function rateLimit(req, res, next) {
    const now = Date.now();
    cleanup(now);

    const key = req.ip || req.connection?.remoteAddress || 'unknown';
    const entry = attempts.get(key);

    if (!entry) {
      attempts.set(key, { startedAt: now, count: 1 });
      return next();
    }

    if (now - entry.startedAt > windowMs) {
      attempts.set(key, { startedAt: now, count: 1 });
      return next();
    }

    entry.count += 1;

    if (entry.count > maxAttempts) {
      return res.status(429).json({
        success: false,
        message: 'محاولات كثيرة. يرجى الانتظار قبل المحاولة مرة أخرى.'
      });
    }

    return next();
  };
}

module.exports = { createRateLimiter };
