const { Server } = require("socket.io");
const { createAdapter } = require("@socket.io/redis-adapter");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const {
  pubClient,
  subClient,
  redisOptions,
  redisUrl,
} = require("../config/redis");
const { handleChatEvents } = require("./chatHandler");
const { handlePresence } = require("./presenceHandler");

let io;

const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: "*", // In production, restrict this
      methods: ["GET", "POST"],
    },
  });

  // Redis Adapter for multi-instance scaling (only if Redis is configured)
  const isRedisConfigured = redisUrl && redisUrl.includes("@");
  if (isRedisConfigured) {
    try {
      io.adapter(createAdapter(pubClient, subClient));
      console.log("🔌 Socket.io Redis adapter enabled");
    } catch (err) {
      console.log("⚠️  Redis adapter failed, using default in-memory adapter");
    }
  } else {
    console.log(
      "⚠️  Using default in-memory socket adapter (single server mode)",
    );
  }

  // Middleware for authentication
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth.token ||
        socket.handshake.headers["authorization"];
      if (!token) {
        return next(new Error("Authentication error"));
      }

      const actualToken = token.startsWith("Bearer ")
        ? token.split(" ")[1]
        : token;
      const decoded = jwt.verify(actualToken, process.env.JWT_SECRET);

      const user = await User.findById(decoded.id).select("-passwordHash");
      if (!user) {
        return next(new Error("User not found"));
      }

      socket.user = user;
      next();
    } catch (err) {
      next(new Error("Authentication error"));
    }
  });

  io.on("connection", (socket) => {
    console.log(`User connected: ${socket.user.username} (${socket.id})`);

    // Join a personal room based on user ID for direct messages
    socket.join(socket.user._id.toString());

    // Initialize module handlers
    handlePresence(io, socket);
    handleChatEvents(io, socket);

    socket.on("disconnect", () => {
      console.log(`User disconnected: ${socket.user.username} (${socket.id})`);
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error("Socket.io is not initialized");
  }
  return io;
};

module.exports = { initSocket, getIO };
