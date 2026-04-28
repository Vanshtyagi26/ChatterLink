const Conversation = require("../models/Conversation");
const Message = require("../models/Message");

// @desc    Get user's conversations
// @route   GET /api/chat/conversations
// @access  Private
const getConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({
      participants: req.user._id,
    })
      .populate("participants", "username avatar status lastSeen")
      .populate("lastMessage")
      .sort({ updatedAt: -1 });

    res.json(conversations);
  } catch (error) {
    res.status(500).json({ message: "Error fetching conversations" });
  }
};

// @desc    Get messages for a conversation
// @route   GET /api/chat/messages/:conversationId
// @access  Private
const getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { page = 1, limit = 50 } = req.query;

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user._id,
    });

    if (!conversation) {
      return res
        .status(403)
        .json({ message: "Not authorized for this conversation" });
    }

    const messages = await Message.find({ conversationId })
      .populate("sender", "username avatar")
      .sort({ createdAt: -1 }) // newest first
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json(messages.reverse()); // send in chronological order
  } catch (error) {
    res.status(500).json({ message: "Error fetching messages" });
  }
};

// @desc    Search messages across user's conversations
// @route   GET /api/chat/search
// @access  Private
const searchMessages = async (req, res) => {
  try {
    const { keyword } = req.query;

    if (!keyword) {
      return res.status(400).json({ message: "Keyword is required" });
    }

    // First find all conversations the user is part of
    const conversations = await Conversation.find({
      participants: req.user._id,
    }).select("_id");
    const conversationIds = conversations.map((c) => c._id);

    // Search messages in those conversations matching the keyword
    const messages = await Message.find({
      conversationId: { $in: conversationIds },
      content: { $regex: keyword, $options: "i" },
    })
      .populate("conversationId", "type name")
      .populate("sender", "username avatar")
      .sort({ createdAt: -1 })
      .limit(20);

    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: "Error searching messages" });
  }
};

// @desc    Create a new conversation or get existing private conversation
// @route   POST /api/chat/conversations
// @access  Private
const createConversation = async (req, res) => {
  try {
    const { receiverId, type = "private", participants, name } = req.body;

    // If it's a private chat, check if conversation already exists
    if (type === "private" && receiverId) {
      let existingConversation = await Conversation.findOne({
        type: "private",
        participants: { $all: [req.user._id, receiverId], $size: 2 },
      }).populate("participants", "username avatar status lastSeen");

      if (existingConversation) {
        return res.status(200).json(existingConversation);
      }

      // Create new private conversation
      const newConversation = await Conversation.create({
        type: "private",
        participants: [req.user._id, receiverId],
      });

      const populatedConv = await Conversation.findById(
        newConversation._id,
      ).populate("participants", "username avatar status lastSeen");

      return res.status(201).json(populatedConv);
    }

    // If it's a group chat
    if (type === "group" && participants && participants.length > 0) {
      // Need to include current user in participants silently if they aren't
      const groupParticipants = [
        ...new Set([...participants, req.user._id.toString()]),
      ];

      const newConversation = await Conversation.create({
        type: "group",
        name: name || "New Group Chat",
        participants: groupParticipants,
        groupAdmin: req.user._id,
      });

      const populatedConv = await Conversation.findById(
        newConversation._id,
      ).populate("participants", "username avatar status lastSeen");

      return res.status(201).json(populatedConv);
    }

    res.status(400).json({ message: "Invalid conversation data" });
  } catch (error) {
    res.status(500).json({ message: "Error creating conversation" });
  }
};

// @desc    Upload file
// @route   POST /api/chat/upload
// @access  Private
const uploadFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const fileUrl = `/uploads/${req.file.filename}`;
    res.json({ fileUrl });
  } catch (error) {
    res.status(500).json({ message: "Error uploading file" });
  }
};

module.exports = {
  getConversations,
  getMessages,
  searchMessages,
  createConversation,
  uploadFile,
};
