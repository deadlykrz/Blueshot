require('dotenv').config();
const { spawn } = require('child_process');
const path = require('path');

// Sentinel Neural Core Launcher

// 1. Start the Discord Bot (Sharded)
const bot = spawn('node', ['shards.js'], { stdio: 'inherit' });

// 2. Start the Dashboard Backend
const dashboard = spawn('node', ['dashboard/backend/server.js'], { 
  stdio: 'inherit',
  cwd: process.cwd() 
});

bot.on('close', (code) => {
  console.log(`[BOT] Connection terminated with code ${code}`);
  process.exit(code);
});

dashboard.on('close', (code) => {
  console.log(`[DASHBOARD] Neural link severed with code ${code}`);
  process.exit(code);
});

process.on('SIGINT', () => {
  bot.kill();
  dashboard.kill();
  process.exit();
});
