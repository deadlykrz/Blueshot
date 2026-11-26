const clear = require('./clear');

module.exports = {
    ...clear,
    data: clear.data.setName('purge').setDescription('Alias for clear')
};
