import { chromium, FullConfig } from '@playwright/test';

async function globalSetup(config: FullConfig) {
  // This will run once before all tests
  // You can add global setup logic here if needed
  console.log('Starting E2E test suite...');
  
  // Wait a bit for the dev server to be fully ready
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  return Promise.resolve();
}

export default globalSetup;