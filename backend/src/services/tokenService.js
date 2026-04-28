const jwt = require('jsonwebtoken');
const { redisClient } = require('../config/redis');

const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN,
    });
};

const storeSession = async (userId, token) => {
    const key = `session:${userId}`;
    // Store session in redis, e.g., for 7 days (604800s)
    await redisClient.set(key, token, 'EX', 7 * 24 * 60 * 60);
};

const removeSession = async (userId) => {
    const key = `session:${userId}`;
    await redisClient.del(key);
};

module.exports = { generateToken, storeSession, removeSession };
