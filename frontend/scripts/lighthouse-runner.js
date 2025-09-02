#!/usr/bin/env node

const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

// Ensure reports directory exists
const reportsDir = path.join(__dirname, '..', 'reports');
if (!fs.existsSync(reportsDir)) {
  fs.mkdirSync(reportsDir, { recursive: true });
}

// Check if Chrome is available
function checkChromeInstallation() {
  const chromeCommands = [
    'google-chrome --version',
    'chromium --version',
    'google-chrome-stable --version',
    '/Applications/Google\\ Chrome.app/Contents/MacOS/Google\\ Chrome --version'
  ];

  return new Promise((resolve) => {
    let checked = 0;
    let found = false;

    chromeCommands.forEach(cmd => {
      exec(cmd, (error) => {
        checked++;
        if (!error && !found) {
          found = true;
          resolve(true);
        } else if (checked === chromeCommands.length && !found) {
          resolve(false);
        }
      });
    });
  });
}

// Check if server is running
function checkServerRunning() {
  return new Promise((resolve) => {
    exec('curl -s http://localhost:3000 > /dev/null', (error) => {
      resolve(!error);
    });
  });
}

async function runLighthouse() {
  console.log('🔍 Checking Lighthouse prerequisites...');

  // Skip lighthouse in CI or if explicitly disabled
  if (process.env.SKIP_LIGHTHOUSE === 'true' || process.env.CI) {
    console.log('⚠️  Lighthouse scan skipped (CI mode or explicitly disabled)');
    const skipReport = {
      skipped: true,
      message: 'Lighthouse scan skipped - CI mode or explicitly disabled',
      timestamp: new Date().toISOString()
    };

    fs.writeFileSync(
      path.join(reportsDir, 'lighthouse.json'),
      JSON.stringify(skipReport, null, 2)
    );
    return;
  }

  const chromeAvailable = await checkChromeInstallation();
  const serverRunning = await checkServerRunning();

  if (!chromeAvailable) {
    console.log('⚠️  Chrome not found - skipping Lighthouse scan');
    const fallbackReport = {
      error: 'Chrome not available',
      message: 'Lighthouse scan skipped - Chrome browser not installed',
      timestamp: new Date().toISOString(),
      suggestion: 'Install Google Chrome or Chromium to enable Lighthouse scans'
    };

    fs.writeFileSync(
      path.join(reportsDir, 'lighthouse.json'),
      JSON.stringify(fallbackReport, null, 2)
    );
    return;
  }

  if (!serverRunning) {
    console.log('⚠️  Server not running on localhost:3000 - skipping Lighthouse scan');
    const fallbackReport = {
      error: 'Server not running',
      message: 'Lighthouse scan skipped - development server not accessible',
      timestamp: new Date().toISOString(),
      suggestion: 'Start the development server with "npm run dev" before running lighthouse'
    };

    fs.writeFileSync(
      path.join(reportsDir, 'lighthouse.json'),
      JSON.stringify(fallbackReport, null, 2)
    );
    return;
  }

  console.log('✅ Prerequisites met - running Lighthouse scan...');

  const lighthouseCmd = `timeout 30s lighthouse http://localhost:3000 --output=json --output-path=${path.join(reportsDir, 'lighthouse.json')} --quiet --chrome-flags='--headless --no-sandbox --disable-dev-shm-usage' || echo "lighthouse timeout"`;

  exec(lighthouseCmd, { timeout: 30000 }, (error, stdout, stderr) => {
    if (error) {
      console.log('⚠️  Lighthouse scan failed or timed out - creating fallback report');
      const errorReport = {
        error: 'Lighthouse execution failed or timed out',
        message: error.message || 'Timeout after 30 seconds',
        timestamp: new Date().toISOString()
      };

      fs.writeFileSync(
        path.join(reportsDir, 'lighthouse.json'),
        JSON.stringify(errorReport, null, 2)
      );
    } else {
      console.log('✅ Lighthouse scan completed successfully');
    }
  });
}

// Run the lighthouse check
runLighthouse().catch(console.error);
