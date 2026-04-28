// DOM Elements
const authScreen = document.getElementById("auth-screen");
const chatScreen = document.getElementById("chat-screen");
const authForm = document.getElementById("auth-form");
const authToggleBtn = document.getElementById("auth-toggle-btn");
const authToggleText = document.getElementById("auth-toggle-text");
const usernameGroup = document.getElementById("username-group");
const logoutBtn = document.getElementById("logout-btn");

const conversationsList = document.getElementById("conversations");
const messagesContainer = document.getElementById("messages-container");
const messageInput = document.getElementById("message-input");
const sendBtn = document.getElementById("send-btn");
const activeChatHeader = document.getElementById("active-chat-header");
const chatInputArea = document.getElementById("chat-input-area");
const typingIndicator = document.getElementById("typing-indicator");

// New Chat Modal Elements
const newChatBtn = document.getElementById("new-chat-btn");
const searchModal = document.getElementById("search-modal");
const closeSearchModalBtn = document.getElementById("close-search-modal");
const globalSearchInput = document.getElementById("global-search-input");
const searchResultsList = document.getElementById("search-results");

// Attachment and Sticker Elements
const attachBtn = document.getElementById("attach-btn");
const stickerBtn = document.getElementById("sticker-btn");
const fileInput = document.getElementById("file-input");
const stickerModal = document.getElementById("sticker-modal");
const closeStickerModalBtn = document.getElementById("close-sticker-modal");
const stickerList = document.getElementById("sticker-list");

// App state
let currentUser = null;
let currentConversation = null;
let conversations = [];
let isLoginMode = true;
let typingTimeout = null;
let usersTyping = new Set();

// Initialize App
const init = async () => {
  const token = localStorage.getItem("token");
  if (token) {
    try {
      api.setToken(token);
      currentUser = await api.getProfile();
      showChatScreen();
    } catch (e) {
      api.clearToken();
      showAuthScreen();
    }
  } else {
    showAuthScreen();
  }

  setupEventListeners();
};

// UI Toggles
const showAuthScreen = () => {
  authScreen.classList.add("active");
  chatScreen.classList.remove("active");
};

const showChatScreen = async () => {
  authScreen.classList.remove("active");
  chatScreen.classList.add("active");

  // Update My Profile UI
  document.getElementById("my-username").textContent = currentUser.username;
  document.getElementById("my-avatar").textContent = currentUser.username
    .charAt(0)
    .toUpperCase();

  // Connect socket
  socketService.connect(api.token, currentUser._id);
  setupSocketListeners();

  // Load data
  await loadConversations();
};

// Auth Actions
authToggleBtn.addEventListener("click", (e) => {
  e.preventDefault();
  isLoginMode = !isLoginMode;

  if (isLoginMode) {
    authToggleText.textContent = "Don't have an account? ";
    authToggleBtn.textContent = "Sign Up";
    usernameGroup.style.display = "none";
    document.getElementById("username").removeAttribute("required");
  } else {
    authToggleText.textContent = "Already have an account? ";
    authToggleBtn.textContent = "Sign In";
    usernameGroup.style.display = "block";
    document.getElementById("username").setAttribute("required", "true");
  }
});

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;

  try {
    const btn = document.getElementById("auth-submit");
    const originalText = btn.textContent;
    btn.textContent = "Please wait...";
    btn.disabled = true;

    if (isLoginMode) {
      const resp = await api.login(email, password);
      currentUser = resp;
    } else {
      const username = document.getElementById("username").value;
      const resp = await api.register(username, email, password);
      currentUser = resp;
    }

    authForm.reset();
    showChatScreen();
  } catch (err) {
    alert(err.message);
  } finally {
    const btn = document.getElementById("auth-submit");
    btn.textContent = isLoginMode ? "Sign In" : "Sign Up";
    btn.disabled = false;
  }
});

logoutBtn.addEventListener("click", () => {
  api.clearToken();
  socketService.disconnect();
  showAuthScreen();
  currentConversation = null;
});

// Chat Data loading
const loadConversations = async () => {
  try {
    conversations = await api.getConversations();
    renderConversations();
  } catch (e) {
    console.error("Error loading conversations", e);
  }
};

const renderConversations = () => {
  conversationsList.innerHTML = "";

  if (conversations.length === 0) {
    conversationsList.innerHTML =
      '<div style="padding: 1rem; color: var(--text-muted); text-align: center;">No conversations yet.</div>';
    return;
  }

  conversations.forEach((convo) => {
    // Determine the other participant
    let otherUser = null;
    if (convo.type === "private") {
      otherUser =
        convo.participants.find((p) => p._id !== currentUser._id) ||
        convo.participants[0];
    }

    const name = convo.type === "private" ? otherUser.username : convo.name;
    const initial = name.charAt(0).toUpperCase();
    const lastMsgText = convo.lastMessage
      ? convo.lastMessage.content
      : "No messages";
    const timeString = convo.lastMessage
      ? new Date(convo.lastMessage.createdAt).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

    // Status dot
    const isOnline = otherUser && otherUser.status === "online";
    const statusDot =
      convo.type === "private"
        ? `<span class="status-indicator ${isOnline ? "online" : "offline"}" style="position: absolute; bottom: 0; right: 0; border: 2px solid var(--bg-panel);"></span>`
        : "";

    const el = document.createElement("div");
    el.className = `conversation-item ${currentConversation && currentConversation._id === convo._id ? "active" : ""}`;
    el.dataset.id = convo._id;

    el.innerHTML = `
      <div style="position: relative;">
        <div class="avatar">${initial}</div>
        ${statusDot}
      </div>
      <div class="convo-details">
        <div class="convo-header">
          <span class="convo-name">${name}</span>
          <span class="convo-time">${timeString}</span>
        </div>
        <div class="convo-last-msg">${lastMsgText}</div>
      </div>
    `;

    el.addEventListener("click", () => openConversation(convo, otherUser));
    conversationsList.appendChild(el);
  });
};

const openConversation = async (convo, otherUser) => {
  currentConversation = convo;
  renderConversations(); // update active state

  const name = convo.type === "private" ? otherUser.username : convo.name;
  const isOnline = otherUser && otherUser.status === "online";

  document.getElementById("active-name").textContent = name;
  document.getElementById("active-avatar").textContent = name
    .charAt(0)
    .toUpperCase();

  const statusEl = document.getElementById("active-status");
  if (convo.type === "private") {
    statusEl.textContent = isOnline ? "Online" : "Offline";
    statusEl.className = `status-text ${isOnline ? "online" : ""}`;
  } else {
    statusEl.textContent = `${convo.participants.length} members`;
    statusEl.className = `status-text`;
  }

  activeChatHeader.style.display = "flex";
  chatInputArea.style.display = "flex";

  messagesContainer.innerHTML =
    '<div style="text-align: center; color: var(--text-muted); margin-top: 2rem;">Loading messages...</div>';

  try {
    const messages = await api.getMessages(convo._id);
    renderMessages(messages);

    // Mark unseen messages as seen
    messages.forEach((msg) => {
      if (msg.sender._id !== currentUser._id && msg.status !== "seen") {
        socketService.markSeen(msg._id, convo._id);
      }
    });
  } catch (e) {
    messagesContainer.innerHTML =
      '<div style="text-align: center; color: var(--error); margin-top: 2rem;">Error loading messages.</div>';
  }
};

const renderMessages = (messages) => {
  messagesContainer.innerHTML = "";

  if (messages.length === 0) {
    messagesContainer.innerHTML = `
      <div class="empty-state">
        <p>No messages yet. Start the conversation!</p>
      </div>
    `;
    return;
  }

  messages.forEach((msg) => appendMessage(msg));
  scrollToBottom();
};

const appendMessage = (msg) => {
  const isSent = msg.sender._id === currentUser._id;

  let statusIcon = "fa-check"; // Sent
  if (msg.status === "delivered") statusIcon = "fa-check-double";
  if (msg.status === "seen") statusIcon = "fa-check-double seen";

  const timeInfo = new Date(msg.createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const msgEl = document.createElement("div");
  msgEl.className = `message ${isSent ? "sent" : "received"}`;
  msgEl.dataset.id = msg._id;

  let contentHtml = "";
  if (msg.type === "image") {
    contentHtml = `<img src="${msg.content}" alt="Image" loading="lazy">`;
  } else if (msg.type === "video") {
    contentHtml = `<video controls><source src="${msg.content}" type="video/mp4"></video>`;
  } else {
    contentHtml = msg.content;
  }

  msgEl.innerHTML = `
    <div class="message-bubble">
      ${contentHtml}
    </div>
    <div class="message-info">
      <span>${timeInfo}</span>
      ${isSent ? `<i class="fa-solid ${statusIcon} msg-status ${msg.status}"></i>` : ""}
    </div>
  `;

  // Remove empty state if present
  const emptyState = messagesContainer.querySelector(".empty-state");
  if (emptyState) emptyState.remove();

  messagesContainer.appendChild(msgEl);
  scrollToBottom();
};

const scrollToBottom = () => {
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
};

// Sending Mechanics
const sendMessage = async () => {
  const content = messageInput.value.trim();
  if (!content || !currentConversation) return;

  const inputVal = content;
  messageInput.value = "";

  // Clear typing timeout
  if (typingTimeout) {
    clearTimeout(typingTimeout);
    typingTimeout = null;
    sendTypingIndicator(false);
  }

  try {
    const newMsg = await socketService.sendMessage(
      currentConversation._id,
      inputVal,
    );
    // Add locally to UI
    newMsg.sender = { _id: currentUser._id, username: currentUser.username }; // mock populate
    appendMessage(newMsg);

    // Update local conversation list
    currentConversation.lastMessage = newMsg;
    renderConversations();
  } catch (err) {
    alert(err);
    messageInput.value = inputVal; // restore
  }
};

sendBtn.addEventListener("click", sendMessage);
messageInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") sendMessage();
});

// Typing Indicator Logic
const sendTypingIndicator = (isTyping) => {
  if (!currentConversation || currentConversation.type !== "private") return;
  const receiverId = currentConversation.participants.find(
    (p) => p._id !== currentUser._id,
  )._id;

  if (isTyping) {
    socketService.sendTypingStart(currentConversation._id, receiverId);
  } else {
    socketService.sendTypingStop(currentConversation._id, receiverId);
  }
};

messageInput.addEventListener("input", () => {
  sendTypingIndicator(true);

  if (typingTimeout) clearTimeout(typingTimeout);

  typingTimeout = setTimeout(() => {
    sendTypingIndicator(false);
  }, 2000);
});

// Socket Event Listeners setup
const setupSocketListeners = () => {
  socketService.on("new_message", (msg) => {
    // If the message is for the currently open conversation, display it
    if (currentConversation && currentConversation._id === msg.conversationId) {
      appendMessage(msg);
      // Automatically mark as seen since we are looking at it
      socketService.markSeen(msg._id, msg.conversationId);
    } else {
      // Find the convo and mark as delivered
      socketService.markDelivered(msg._id, msg.conversationId);
      // Reload conversations to update last message snippet and read state
      loadConversations();
    }
  });

  socketService.on("message_status_update", ({ messageId, status }) => {
    // Find the message in the DOM and update ticks
    const msgEl = document.querySelector(`.message[data-id="${messageId}"]`);
    if (msgEl) {
      const icon = msgEl.querySelector(".msg-status");
      if (icon) {
        if (status === "delivered") {
          icon.className = "fa-solid fa-check-double msg-status delivered";
        } else if (status === "seen") {
          icon.className = "fa-solid fa-check-double msg-status seen";
        }
      }
    }
  });

  socketService.on("user_status", ({ userId, status }) => {
    // Refresh conversation list to show correct dots
    // In a real app we'd mutate state directly without full reload
    loadConversations();

    // If we have an active chat with this user, update header
    if (currentConversation && currentConversation.type === "private") {
      const otherUser = currentConversation.participants.find(
        (p) => p._id !== currentUser._id,
      );
      if (otherUser && otherUser._id === userId) {
        const isOnline = status === "online";
        const statusEl = document.getElementById("active-status");
        statusEl.textContent = isOnline ? "Online" : "Offline";
        statusEl.className = `status-text ${isOnline ? "online" : ""}`;
      }
    }
  });

  socketService.on("user_typing", ({ conversationId, userId }) => {
    if (currentConversation && currentConversation._id === conversationId) {
      typingIndicator.style.display = "block";
      setTimeout(() => {
        // Auto hide fallback if no stop received
        typingIndicator.style.display = "none";
      }, 3000);
    }
  });

  socketService.on("user_stop_typing", ({ conversationId, userId }) => {
    if (currentConversation && currentConversation._id === conversationId) {
      typingIndicator.style.display = "none";
    }
  });
};

const setupEventListeners = () => {
  // Setup real-time search filtering within local list
  document.getElementById("search-input").addEventListener("input", (e) => {
    const term = e.target.value.toLowerCase();
    const items = document.querySelectorAll(".conversation-item");
    items.forEach((item) => {
      const name = item.querySelector(".convo-name").textContent.toLowerCase();
      if (name.includes(term)) {
        item.style.display = "flex";
      } else {
        item.style.display = "none";
      }
    });
  });

  // New Chat Modal Logic
  if (newChatBtn) {
    newChatBtn.addEventListener("click", () => {
      searchModal.style.display = "flex";
      globalSearchInput.value = "";
      searchResultsList.innerHTML =
        '<div style="padding: 1rem; color: var(--text-muted); text-align: center;">Type to search users...</div>';
      globalSearchInput.focus();
    });
  }

  if (closeSearchModalBtn) {
    closeSearchModalBtn.addEventListener("click", () => {
      searchModal.style.display = "none";
    });
  }

  let globalSearchTimeout = null;
  if (globalSearchInput) {
    globalSearchInput.addEventListener("input", (e) => {
      const term = e.target.value.trim();
      if (globalSearchTimeout) clearTimeout(globalSearchTimeout);

      if (!term) {
        searchResultsList.innerHTML =
          '<div style="padding: 1rem; color: var(--text-muted); text-align: center;">Type to search users...</div>';
        return;
      }

      globalSearchTimeout = setTimeout(async () => {
        searchResultsList.innerHTML =
          '<div style="padding: 1rem; color: var(--text-muted); text-align: center;">Searching...</div>';
        try {
          const users = await api.searchUsers(term);
          renderSearchResults(users);
        } catch (err) {
          searchResultsList.innerHTML =
            '<div style="padding: 1rem; color: var(--error); text-align: center;">Error searching users.</div>';
        }
      }, 500);
    });
  }

  // Attachment and Sticker Event Listeners
  if (attachBtn) {
    attachBtn.addEventListener("click", () => {
      fileInput.click();
    });
  }

  if (fileInput) {
    fileInput.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      try {
        const { fileUrl } = await api.uploadFile(file);
        const type = file.type.startsWith("image/") ? "image" : "video";
        await socketService.sendMessage(currentConversation._id, fileUrl, type);
      } catch (err) {
        alert("Error uploading file");
      }
      fileInput.value = "";
    });
  }

  if (stickerBtn) {
    stickerBtn.addEventListener("click", () => {
      populateStickers();
      stickerModal.style.display = "flex";
    });
  }

  if (closeStickerModalBtn) {
    closeStickerModalBtn.addEventListener("click", () => {
      stickerModal.style.display = "none";
    });
  }
};

const renderSearchResults = (users) => {
  searchResultsList.innerHTML = "";
  if (users.length === 0) {
    searchResultsList.innerHTML =
      '<div style="padding: 1rem; color: var(--text-muted); text-align: center;">No users found.</div>';
    return;
  }

  users.forEach((user) => {
    const initial = user.username.charAt(0).toUpperCase();
    const item = document.createElement("div");
    item.className = "search-result-item";
    item.style.cssText =
      "display: flex; align-items: center; gap: 1rem; padding: 0.75rem; border-radius: var(--radius); cursor: pointer; transition: background var(--transition);";

    item.innerHTML = `
            <div class="avatar" style="width: 40px; height: 40px; min-width: 40px;">${initial}</div>
            <div class="search-result-info" style="flex: 1;">
                <div class="search-result-name" style="font-weight: 500; color: var(--text-color);">${user.username}</div>
                <div class="search-result-email" style="font-size: 0.85rem; color: var(--text-muted);">${user.email}</div>
            </div>
        `;

    item.addEventListener("hover", () => {
      item.style.background = "var(--bg-app)";
    });
    item.addEventListener("mouseout", () => {
      item.style.background = "transparent";
    });

    item.addEventListener("click", async () => {
      searchModal.style.display = "none";
      try {
        // Check if we already have a conversation with this user locally
        let existingConvo = conversations.find(
          (c) =>
            c.type === "private" &&
            c.participants.some((p) => p._id === user._id),
        );

        if (existingConvo) {
          openConversation(existingConvo, user);
        } else {
          // Create a new conversation via API
          const newConvo = await api.createConversation(user._id);
          await loadConversations();

          // The loaded conversation might have different populated structure, so find it
          const loadedConvo = conversations.find((c) => c._id === newConvo._id);
          if (loadedConvo) {
            openConversation(loadedConvo, user);
          }
        }
      } catch (err) {
        alert("Error creating conversation");
      }
    });

    searchResultsList.appendChild(item);
  });
};

// Sticker Functions
const populateStickers = () => {
  const stickers = [
    "😀",
    "😂",
    "😍",
    "🤔",
    "😎",
    "👍",
    "❤️",
    "🔥",
    "🎉",
    "🙌",
    "😢",
    "😡",
    "🤗",
    "🤩",
    "🥳",
    "😴",
    "😭",
    "😱",
    "🤤",
    "🤪",
    "🥺",
    "😇",
    "🤡",
    "👻",
    "💀",
    "🐶",
    "🐱",
    "🐭",
    "🐹",
    "🐰",
    "🦊",
    "🐻",
    "🐼",
    "🐨",
    "🐯",
    "🦁",
    "🐮",
    "🐷",
    "🐽",
    "🐸",
    "🐵",
    "🙈",
    "🙉",
    "🙊",
    "🐒",
    "🐔",
    "🐧",
    "🐦",
    "🐤",
    "🐣",
    "🐥",
    "🦆",
    "🦅",
    "🦉",
    "🦇",
    "🐺",
    "🐗",
    "🐴",
    "🦄",
    "🐝",
    "🐛",
    "🦋",
    "🐌",
    "🐞",
    "🐜",
    "🦗",
    "🕷️",
    "🦂",
    "🐢",
    "🐍",
    "🦎",
    "🦖",
    "🦕",
    "🐙",
    "🦑",
    "🦐",
    "🦞",
    "🦀",
    "🐡",
    "🐠",
    "🐟",
    "🐬",
    "🐳",
    "🐋",
    "🦈",
    "🐊",
    "🐅",
    "🐆",
    "🦓",
    "🦍",
    "🦧",
    "🐘",
    "🦛",
    "🦏",
    "🐪",
    "🐫",
    "🦒",
    "🦘",
    "🐃",
    "🐂",
    "🐄",
    "🐎",
    "🐖",
    "🐏",
    "🐑",
    "🦙",
    "🐐",
    "🦌",
    "🐕",
    "🐩",
    "🦮",
    "🐕‍🦺",
    "🐈",
    "🐈‍⬛",
    "🐓",
    "🦃",
    "🦚",
    "🦜",
    "🦢",
    "🦩",
    "🕊️",
    "🐇",
    "🦝",
    "🦨",
    "🦡",
    "🦦",
    "🦥",
    "🐁",
    "🐀",
    "🐿️",
    "🦔",
  ];
  stickerList.innerHTML = "";
  stickers.forEach((sticker) => {
    const item = document.createElement("div");
    item.className = "sticker-item";
    item.textContent = sticker;
    item.addEventListener("click", async () => {
      stickerModal.style.display = "none";
      await socketService.sendMessage(
        currentConversation._id,
        sticker,
        "sticker",
      );
    });
    stickerList.appendChild(item);
  });
};

// Bootstrap
document.addEventListener("DOMContentLoaded", init);
