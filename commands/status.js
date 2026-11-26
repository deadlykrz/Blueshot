const presence = require('./presence');

module.exports = {
    ...presence,
    data: {
        ...presence.data.toJSON(),
        name: 'status',
        description: "Alias for presence"
    }
};
