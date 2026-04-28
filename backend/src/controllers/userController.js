const User = require('../models/User');

// @desc    Get all users or search by username/email
// @route   GET /api/users
// @access  Private
const getUsers = async (req, res) => {
    try {
        const { search } = req.query;
        let query = {};

        // Exclude the current user from the search results
        query._id = { $ne: req.user._id };

        if (search) {
            query.$or = [
                { username: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } }
            ];
        }

        const users = await User.find(query).select('-passwordHash').limit(20);
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching users' });
    }
};

module.exports = {
    getUsers
};
