const userinfo = require('./userinfo');

module.exports = {
    ...userinfo,
    data: userinfo.data.setName('profile').setDescription('Alias for userinfo')
};
