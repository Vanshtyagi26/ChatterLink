const { redisClient, pubClient } = require('../config/redis');
const User = require('../models/User');

const handlePresence = (io, socket) => {
    const userId = socket.user._id.toString();
    const presenceKey = `presence:${userId}`;

    // Mark user as online
    const setOnline = async () => {
        await redisClient.set(presenceKey, 'online', 'EX', 65); // 65 seconds TTL
        await User.findByIdAndUpdate(userId, { status: 'online' });

        // Broadcast status to others (optimistic presence)
        socket.broadcast.emit('user_status', { userId, status: 'online' });
    };

    setOnline();

    // Heartbeat ping from client every 30-60s
    socket.on('heartbeat', async () => {
        await redisClient.set(presenceKey, 'online', 'EX', 65);
    });

    socket.on('disconnect', async () => {
        // Check if user has other active sockets before marking offline
        const activeSockets = await io.in(userId).fetchSockets();

        if (activeSockets.length === 0) {
            // User is completely offline
            await redisClient.del(presenceKey);
            await User.findByIdAndUpdate(userId, {
                status: 'offline',
                lastSeen: new Date()
            });

            // Broadcast offline status
            socket.broadcast.emit('user_status', {
                userId,
                status: 'offline',
                lastSeen: new Date()
            });
        }
    });
};

module.exports = { handlePresence };
