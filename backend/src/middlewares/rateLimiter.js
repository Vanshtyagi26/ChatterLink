const { redisClient } = require('../config/redis');

// Redis-based sliding window rate limiter
// Max 20 messages per minute allowed per user
const messageRateLimiter = async (req, res, next) => {
    if (!req.user) return next();

    const userId = req.user._id.toString();
    const key = `rate_limit:msgs:${userId}`;
    const LIMIT = 20;
    const WINDOW_IN_SECONDS = 60;

    try {
        const current = await redisClient.incr(key);
        if (current === 1) {
            await redisClient.expire(key, WINDOW_IN_SECONDS);
        }

        if (current > LIMIT) {
            return res.status(429).json({
                message: 'Rate limit exceeded. Maximum 20 messages per minute allowed.'
            });
        }

        next();
    } catch (error) {
        console.error('Rate Limiter Error:', error);
        next(); // Fail open if Redis fails, to not block legitimate traffic completely
    }
};

module.exports = { messageRateLimiter };
