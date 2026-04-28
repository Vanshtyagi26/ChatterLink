const API_URL = "http://localhost:5001/api";

class ApiService {
  constructor() {
    this.token = localStorage.getItem("token") || null;
  }

  setToken(token) {
    this.token = token;
    localStorage.setItem("token", token);
  }

  clearToken() {
    this.token = null;
    localStorage.removeItem("token");
  }

  async request(endpoint, options = {}) {
    const headers = {
      "Content-Type": "application/json",
      ...options.headers,
    };

    if (this.token) {
      headers["Authorization"] = `Bearer ${this.token}`;
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || "Something went wrong");
    }

    return data;
  }

  async login(email, password) {
    const data = await this.request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    this.setToken(data.token);
    return data;
  }

  async register(username, email, password) {
    const data = await this.request("/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, email, password }),
    });
    this.setToken(data.token);
    return data;
  }

  async getProfile() {
    return this.request("/auth/profile");
  }

  async getConversations() {
    return this.request("/chat/conversations");
  }

  async getMessages(conversationId) {
    return this.request(`/chat/messages/${conversationId}`);
  }

  async searchUsers(query) {
    return this.request(`/users?search=${encodeURIComponent(query)}`);
  }

  async createConversation(receiverId) {
    return this.request("/chat/conversations", {
      method: "POST",
      body: JSON.stringify({ receiverId, type: "private" }),
    });
  }

  async uploadFile(file) {
    const formData = new FormData();
    formData.append("file", file);
    const headers = this.token ? { Authorization: `Bearer ${this.token}` } : {};
    return this.request("/chat/upload", {
      method: "POST",
      body: formData,
      headers,
    });
  }
}

const api = new ApiService();
