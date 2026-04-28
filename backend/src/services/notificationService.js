const { Queue, Worker } = require("bullmq");
const {
  redisOptions,
  redisUrl,
  pubClient,
  redisClient,
} = require("../config/redis");
const Notification = require("../models/Notification");

const Redis = require("ioredis");

// Check if Redis is properly configured
const isRedisConfigured = redisUrl && redisUrl.includes("@");

// Initialize BullMQ Queue only if Redis is configured
let notificationQueue = null;
let notificationWorker = null;

if (isRedisConfigured) {
  try {
    notificationQueue = new Queue("notifications", {
      connection: new Redis(redisUrl, {
        ...redisOptions,
        maxRetriesPerRequest: null,
      }),
    });

    notificationWorker = new Worker(
      "notifications",
      async (job) => {
        const { userId, type, payload } = job.data;

        const notification = await Notification.create({
          userId,
          type,
          payload,
        });

        console.log(`[Queue] Saved notification for offline user ${userId}`);
        pubClient.publish(
          "notifications_channel",
          JSON.stringify({ userId, notification }),
        );
      },
      {
        connection: new Redis(redisUrl, {
          ...redisOptions,
          maxRetriesPerRequest: null,
        }),
      },
    );

    notificationWorker.on("completed", (job) => {
      console.log(`Job ${job.id} has completed!`);
    });

    notificationWorker.on("failed", (job, err) => {
      console.log(`Job ${job.id} has failed with ${err.message}`);
    });
  } catch (err) {
    console.error("Failed to initialize BullMQ:", err.message);
  }
} else {
  console.log(
    "⚠️  BullMQ disabled, using direct MongoDB storage for notifications",
  );
}

// Fallback: Direct MongoDB storage when Redis is not available
const sendOfflineNotification = async (userId, type, payload) => {
  if (notificationQueue) {
    try {
      await notificationQueue.add(
        "offline_notification",
        {
          userId,
          type,
          payload,
        },
        {
          attempts: 3,
          backoff: {
            type: "exponential",
            delay: 1000,
          },
        },
      );
    } catch (err) {
      console.error("Queue add failed, using direct storage:", err.message);
      // Fallback to direct MongoDB storage
      await Notification.create({ userId, type, payload });
    }
  } else {
    // Direct MongoDB storage when BullMQ is not available
    await Notification.create({ userId, type, payload });
    console.log(`[Direct] Saved notification for offline user ${userId}`);
  }
};

module.exports = {
  sendOfflineNotification,
  notificationQueue,
};
