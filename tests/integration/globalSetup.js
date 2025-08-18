/**
 * Global setup for integration tests
 */

const { execSync } = require('child_process');
const fetch = require('node-fetch');
const path = require('path');

module.exports = async () => {
  console.log('🏗️  Setting up integration test environment...');
  
  try {
    // Step 1: Ensure test database is clean and populated
    console.log('🗄️  Setting up test database...');
    const scriptPath = path.resolve(__dirname, '../../scripts/add-frontend-test-data.js');
    execSync(`node "${scriptPath}"`, { 
      stdio: 'pipe',
      cwd: path.resolve(__dirname, '../..')
    });
    console.log('✅ Test database ready');
    
    // Step 2: Wait for server to be ready (if not already running)
    const baseUrl = process.env.TEST_BASE_URL || 'http://localhost:3002';
    const maxRetries = 30;
    let retries = 0;
    
    console.log(`🌐 Waiting for server at ${baseUrl}...`);
    
    while (retries < maxRetries) {
      try {
        const response = await fetch(`${baseUrl}/api/health`, { 
          timeout: 2000,
          method: 'GET'
        });
        
        if (response.ok) {
          console.log('✅ Server is ready');
          break;
        }
      } catch (error) {
        retries++;
        if (retries === maxRetries) {
          console.error('❌ Server not available. Please start the development server:');
          console.error('   cd frontend && npm run dev');
          process.exit(1);
        }
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    console.log('🎯 Integration test environment setup complete\n');
    
  } catch (error) {
    console.error('❌ Failed to setup integration test environment:', error.message);
    process.exit(1);
  }
};