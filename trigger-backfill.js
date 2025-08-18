#!/usr/bin/env node

const https = require('https');
const http = require('http');

// Configuration for the backfill request
const config = {
  // You'll need to replace this with your actual production domain
  hostname: 'nawaah.vercel.app', // or your actual production domain
  port: 443,
  path: '/api/admin/backfill-matches',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-admin-key': process.env.ADMIN_API_KEY || 'dev-admin-key-not-secure' // Use environment variable or fallback
  }
};

// Request payload - using specific seeker IDs to bypass the relationship issue
const payload = {
  communityPoolId: "9dffdf5d-dd81-4cf1-acb9-18efcbbaac8e",
  seekerIds: [
    "1737d99a-b654-4a3e-941f-0d5f2844b9f0", // Israa (female)
    "c94073cf-c4de-46fb-8f1e-a78a7a746782", // Beso (male)
    "d19b9ddf-5212-459c-9ec2-fb16e236c7d2", // Ahmed (male)
    "4ec9900c-faa0-41dd-ae50-a4c3ec1e801e", // Samy (male)
    "283f37a4-4287-4a83-b509-6951fb89c414"  // Mohamed (male)
  ],
  dryRun: false, // Set to true for preview, false for actual execution
  matchRound: Math.floor(Date.now() / 1000) // Current timestamp as match round
};

async function triggerBackfill() {
  console.log('🚀 Triggering backfill matches endpoint...');
  console.log('Configuration:', {
    hostname: config.hostname,
    path: config.path,
    communityPoolId: payload.communityPoolId,
    dryRun: payload.dryRun
  });

  return new Promise((resolve, reject) => {
    const requestBody = JSON.stringify(payload);

    config.headers['Content-Length'] = Buffer.byteLength(requestBody);

    const req = https.request(config, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          console.log('✅ Backfill response received');
          console.log('Status:', res.statusCode);
          console.log('Response:', JSON.stringify(response, null, 2));

          if (res.statusCode === 200) {
            console.log('🎉 Backfill completed successfully!');
            console.log(`Processed ${response.processedSeekers} seekers`);
            console.log(`Generated ${response.totalMatches} total matches`);
            resolve(response);
          } else {
            console.error('❌ Backfill failed with status:', res.statusCode);
            reject(new Error(`HTTP ${res.statusCode}: ${response.error || response.message}`));
          }
        } catch (error) {
          console.error('❌ Failed to parse response:', error.message);
          console.log('Raw response:', data);
          reject(error);
        }
      });
    });

    req.on('error', (error) => {
      console.error('❌ Request failed:', error.message);
      reject(error);
    });

    // Send the request
    req.write(requestBody);
    req.end();
  });
}

// Alternative function to trigger locally if running dev server
async function triggerLocalBackfill() {
  console.log('🔧 Triggering local backfill...');

  const localConfig = {
    hostname: 'localhost',
    port: 3000,
    path: '/api/admin/backfill-matches',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-key': 'dev-admin-key-not-secure'
    }
  };

  return new Promise((resolve, reject) => {
    const requestBody = JSON.stringify(payload);
    localConfig.headers['Content-Length'] = Buffer.byteLength(requestBody);

    const req = http.request(localConfig, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          console.log('Local backfill response:', JSON.stringify(response, null, 2));
          resolve(response);
        } catch (error) {
          console.log('Raw response:', data);
          reject(error);
        }
      });
    });

    req.on('error', (error) => {
      console.log('Local request failed, trying production...');
      triggerBackfill().then(resolve).catch(reject);
    });

    req.write(requestBody);
    req.end();
  });
}

// Main execution
async function main() {
  try {
    console.log('🎯 Starting PRODUCTION backfill process...');

    // Go directly to production, skip local
    await triggerBackfill();

  } catch (error) {
    console.error('❌ Backfill failed:', error.message);
    process.exit(1);
  }
}

// Run the backfill
main().then(() => {
  console.log('🏁 Backfill process completed');
  process.exit(0);
}).catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});

// Export functions for potential reuse
module.exports = { triggerBackfill, triggerLocalBackfill };
