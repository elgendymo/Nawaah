#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Load hours from config/deployment/cron.config
const configPath = path.join(__dirname, '..', 'config', 'deployment', 'cron.config');
let hours = 24;
if (fs.existsSync(configPath)) {
  const content = fs.readFileSync(configPath, 'utf8');
  const match = content.match(/BATCH_CRON_HOURS=(\d+)/);
  if (match) {
    hours = parseInt(match[1], 10);
  }
}

// Determine schedule string
const schedule = hours >= 24 ? '0 0 * * *' : `0 */${hours} * * *`;

// Update frontend/vercel.json
const vercelPath = path.join(__dirname, '..', 'frontend', 'vercel.json');
const vercel = JSON.parse(fs.readFileSync(vercelPath, 'utf8'));
if (vercel.crons && vercel.crons.length > 0) {
  vercel.crons[0].schedule = schedule;
} else {
  vercel.crons = [{ path: '/api/cron/batch', schedule }];
}
fs.writeFileSync(vercelPath, JSON.stringify(vercel, null, 2) + '\n');
console.log(`Updated cron schedule to ${schedule}`);
