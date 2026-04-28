const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const {
  getConversations,
  getMessages,
  searchMessages,
  createConversation,
  uploadFile,
} = require("../controllers/chatController");
const { protect } = require("../middlewares/authMiddleware");
const { messageRateLimiter } = require("../middlewares/rateLimiter");

const upload = multer({
  dest: path.join(__dirname, "../uploads/"),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    if (
      file.mimetype.startsWith("image/") ||
      file.mimetype.startsWith("video/")
    ) {
      cb(null, true);
    } else {
      cb(new Error("Only images and videos are allowed"));
    }
  },
});

router.post("/conversations", protect, createConversation);
router.get("/conversations", protect, getConversations);
router.get("/messages/:conversationId", protect, getMessages);
router.get("/search", protect, searchMessages);
router.post(
  "/upload",
  protect,
  upload.single("file"),
  (req, res, next) => {
    // Handle multer errors
    if (req.fileValidationError) {
      return res.status(400).json({ message: req.fileValidationError });
    }
    next();
  },
  uploadFile,
);

module.exports = router;
