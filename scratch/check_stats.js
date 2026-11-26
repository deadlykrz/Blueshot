const dns = require('node:dns');
const dnsPromises = require('node:dns/promises');
dnsPromises.setServers(['8.8.8.8', '8.8.4.4']);
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function check() {
    await mongoose.connect(process.env.MONGODB_URI);
    const Settings = mongoose.model('Settings', new mongoose.Schema({ module: String, guildId: String, settings: Object }));
    const stats = await Settings.findOne({ module: 'global', guildId: 'stats' });
    console.log('Stats Doc:', JSON.stringify(stats, null, 2));
    process.exit(0);
}
check();
