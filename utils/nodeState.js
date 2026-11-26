const activeNodeSetups = new Map();

module.exports = {
    setNodeState: (userId, data) => activeNodeSetups.set(userId, data),
    getNodeState: (userId) => activeNodeSetups.get(userId),
    removeNodeState: (userId) => activeNodeSetups.delete(userId)
};
