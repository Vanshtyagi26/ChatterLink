// Load env vars FIRST before any other imports that depend on process.env
const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
const http = require("http");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const path = require("path");
const connectDB = require("./config/db");
const { errorHandler, notFound } = require("./middlewares/errorMiddleware");
const { initSocket } = require("./sockets");

// Initializing the process
connectDB();

const app = express();
const server = http.createServer(app);

// Sockets
initSocket(server);

// Middleware
app.use(cors());
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'", "https://cdn.socket.io"],
        connectSrc: ["'self'", "ws:", "wss:", "https://cdn.socket.io"],
      },
    },
  }),
);
app.use(morgan("dev"));
app.use(express.json());

// Serve static files from frontend
app.use(express.static(path.resolve(__dirname, "../../frontend")));

// Serve uploaded files
app.use("/uploads", express.static(path.resolve(__dirname, "../uploads")));

// Middleware to serve index.html for non-API GET requests
app.use((req, res, next) => {
  if (req.path.startsWith("/api") || req.method !== "GET") {
    return next();
  }
  res.sendFile(path.resolve(__dirname, "../../frontend/index.html"));
});

// Routes
const authRoutes = require("./routes/authRoutes");
const chatRoutes = require("./routes/chatRoutes");
const userRoutes = require("./routes/userRoutes");

app.use("/api/auth", authRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/users", userRoutes);

// Error Middleware
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5003;

server.listen(PORT, () => {
  console.log(
    `Server running in ${process.env.NODE_ENV || "development"} mode on port ${PORT}`,
  );
});
