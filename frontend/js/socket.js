class SocketService {
  constructor() {
    this.socket = null;
    this.userId = null;
    this.callbacks = {};
  }

  connect(token, userId) {
    if (this.socket) {
      this.socket.disconnect();
    }

    this.userId = userId;

    this.socket = io("http://localhost:5001", {
      auth: { token },
    });

    this.socket.on("connect", () => {
      console.log("Socket connected:", this.socket.id);
      this.startHeartbeat();
    });

    this.socket.on("disconnect", () => {
      console.log("Socket disconnected");
      this.stopHeartbeat();
    });

    // Listen to events and route to registered callbacks
    this.socket.on("new_message", (msg) => this.trigger("new_message", msg));
    this.socket.on("message_status_update", (data) =>
      this.trigger("message_status_update", data),
    );
    this.socket.on("user_typing", (data) => this.trigger("user_typing", data));
    this.socket.on("user_stop_typing", (data) =>
      this.trigger("user_stop_typing", data),
    );
    this.socket.on("user_status", (data) => this.trigger("user_status", data));
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  on(event, callback) {
    if (!this.callbacks[event]) {
      this.callbacks[event] = [];
    }
    this.callbacks[event].push(callback);
  }

  trigger(event, data) {
    if (this.callbacks[event]) {
      this.callbacks[event].forEach((cb) => cb(data));
    }
  }

  sendMessage(conversationId, content, type = "text") {
    return new Promise((resolve, reject) => {
      if (!this.socket) return reject("No socket connection");

      this.socket.emit(
        "send_message",
        {
          conversationId,
          content,
          type,
        },
        (response) => {
          if (response && response.error) {
            reject(response.error);
          } else {
            resolve(response.message);
          }
        },
      );
    });
  }

  sendTypingStart(conversationId, receiverId) {
    if (this.socket) {
      this.socket.emit("typing_start", { conversationId, receiverId });
    }
  }

  sendTypingStop(conversationId, receiverId) {
    if (this.socket) {
      this.socket.emit("typing_stop", { conversationId, receiverId });
    }
  }

  markDelivered(messageId, conversationId) {
    if (this.socket) {
      this.socket.emit("mark_delivered", { messageId, conversationId });
    }
  }

  markSeen(messageId, conversationId) {
    if (this.socket) {
      this.socket.emit("mark_seen", { messageId, conversationId });
    }
  }

  startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      if (this.socket && this.socket.connected) {
        this.socket.emit("heartbeat");
      }
    }, 30000); // Every 30s
  }

  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }
}

const socketService = new SocketService();
