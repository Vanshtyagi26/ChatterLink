const Redis = require("ioredis");

// Check if Redis is configured
const hasRedisConfig = process.env.REDIS_HOST && process.env.REDIS_HOST !== "";

let redisClient, pubClient, subClient, redisOptions, redisUrl;

if (hasRedisConfig) {
  redisUrl =
    process.env.REDIS_TLS === "true"
      ? `rediss://:${process.env.REDIS_PASSWORD || ""}@${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`
      : `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`;

  redisOptions = {
    maxRetriesPerRequest: null,
    family: 0,
    retryStrategy: (times) => {
      if (times > 3) {
        console.log("Redis connection failed, using fallback mode");
        return null; // Stop retrying
      }
      return Math.min(times * 200, 2000);
    },
    lazyConnect: true,
  };

  redisClient = new Redis(redisUrl, redisOptions);
  pubClient = new Redis(redisUrl, redisOptions);
  subClient = new Redis(redisUrl, redisOptions);

  redisClient.on("error", (err) =>
    console.error("Redis Client Error", err.message),
  );
  redisClient.on("connect", () => console.log("Redis Client Connected"));
} else {
  console.log("⚠️  No Redis configured, using in-memory fallback mode");

  // In-memory fallback implementation
  const memoryStore = new Map();

  redisClient = {
    get: (key) => Promise.resolve(memoryStore.get(key)),
    set: (key, value, mode, ttl) => {
      memoryStore.set(key, value);
      if (ttl) setTimeout(() => memoryStore.delete(key), ttl * 1000);
      return Promise.resolve("OK");
    },
    del: (key) => {
      memoryStore.delete(key);
      return Promise.resolve(1);
    },
    incr: (key) => {
      const val = parseInt(memoryStore.get(key) || "0") + 1;
      memoryStore.set(key, val.toString());
      return Promise.resolve(val);
    },
    expire: (key, ttl) => Promise.resolve(1),
    publish: (channel, message) => Promise.resolve(0),
    subscribe: () => Promise.resolve(),
    on: () => {},
    duplicate: () => redisClient,
  };

  pubClient = redisClient;
  subClient = redisClient;
  redisOptions = {};
  redisUrl = ""; // Empty when no Redis
}

module.exports = {
  redisClient,
  pubClient,
  subClient,
  redisOptions,
  redisUrl,
};
