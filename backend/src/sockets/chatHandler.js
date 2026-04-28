const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const { sendOfflineNotification } = require('../services/notificationService');
const { redisClient } = require('../config/redis');

const handleChatEvents = (io, socket) => {
    const userId = socket.user._id.toString();

    // Typing indicators
    socket.on('typing_start', ({ conversationId, receiverId }) => {
        // We broadcast to the specific room or user mapping
        socket.to(receiverId).emit('user_typing', { conversationId, userId });
    });

    socket.on('typing_stop', ({ conversationId, receiverId }) => {
        socket.to(receiverId).emit('user_stop_typing', { conversationId, userId });
    });

    // Sending a message
    socket.on('send_message', async (data, callback) => {
        try {
            const { conversationId, content, type = 'text', fileUrl } = data;

            // 1. Rate Limiting Check
            const rateKey = `rate_limit:msgs:${userId}`;
            const current = await redisClient.incr(rateKey);
            if (current === 1) await redisClient.expire(rateKey, 60);
            if (current > 20) {
                if (callback) callback({ error: 'Rate limit exceeded' });
                return;
            }

            // 2. Validate Conversation
            const conversation = await Conversation.findOne({
                _id: conversationId,
                participants: userId
            });

            if (!conversation) {
                if (callback) callback({ error: 'Invalid conversation' });
                return;
            }

            // 3. Save Message to DB
            const message = await Message.create({
                conversationId,
                sender: userId,
                content,
                type,
                fileUrl,
                status: 'sent'
            });

            // Update last message in conversation
            conversation.lastMessage = message._id;
            await conversation.save();

            // Find receivers
            const receivers = conversation.participants.filter(p => p.toString() !== userId);

            // Determine if it was sent successfully (ack to sender)
            if (callback) callback({ success: true, message });

            // 4. Emit to all receivers
            for (const receiverId of receivers) {
                const receiverIdStr = receiverId.toString();

                // Emit in real-time
                io.to(receiverIdStr).emit('new_message', message);

                // Check if receiver is online for push notification
                const isOnline = await redisClient.get(`presence:${receiverIdStr}`);
                if (!isOnline) {
                    // If offline, queue notification
                    await sendOfflineNotification(receiverIdStr, 'new_message', {
                        messageId: message._id,
                        senderName: socket.user.username,
                        conversationId
                    });
                }
            }

        } catch (error) {
            console.error('Socket send_message error:', error);
            if (callback) callback({ error: 'Server error saving message' });
        }
    });

    // Message Deliveries and Reads
    socket.on('mark_delivered', async ({ messageId, conversationId }) => {
        await Message.findByIdAndUpdate(messageId, { status: 'delivered' });

        // Find sender to notify them it was delivered
        const message = await Message.findById(messageId);
        if (message) {
            io.to(message.sender.toString()).emit('message_status_update', {
                messageId,
                conversationId,
                status: 'delivered'
            });
        }
    });

    socket.on('mark_seen', async ({ messageId, conversationId }) => {
        await Message.findByIdAndUpdate(messageId, { status: 'seen' });

        const message = await Message.findById(messageId);
        if (message) {
            io.to(message.sender.toString()).emit('message_status_update', {
                messageId,
                conversationId,
                status: 'seen'
            });
        }
    });

    // Join a group room
    socket.on('join_group', ({ groupId }) => {
        socket.join(groupId);
    });
};

module.exports = { handleChatEvents };
