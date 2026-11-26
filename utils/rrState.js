const rrStates = new Map();

function setRRState(userId, state) {
    rrStates.set(userId, { ...state, timestamp: Date.now() });
}

function getRRState(userId) {
    const state = rrStates.get(userId);
    if (state && Date.now() - state.timestamp > 600000) { // 10 minute timeout
        rrStates.delete(userId);
        return null;
    }
    return state;
}

function removeRRState(userId) {
    rrStates.delete(userId);
}

module.exports = { setRRState, getRRState, removeRRState };
