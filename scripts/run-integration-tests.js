#!/usr/bin/env node

/**
 * Integration Test Runner
 * 
 * This script manages the complete integration test process:
 * 1. Starts the development server if needed
 * 2. Runs the integration tests
 * 3. Generates test reports
 * 4. Cleans up resources
 */

const { spawn} = require('child_process');
const fetch = require('node-fetch');
const path = require('path');
const fs = require('fs');

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3002';
const PROJECT_ROOT = path.resolve(__dirname, '..');

class IntegrationTestRunner {
  constructor() {
    this.serverProcess = null;
    this.serverStarted = false;
  }

  async run() {
    console.log('🚀 Starting Integration Test Runner...\n');
    
    try {
      // Step 1: Check if server is already running
      await this.checkServer();
      
      // Step 2: Start server if needed
      if (!this.serverStarted) {
        await this.startServer();
      }
      
      // Step 3: Run integration tests
      const testResults = await this.runTests();
      
      // Step 4: Generate summary
      this.generateSummary(testResults);
      
      // Step 5: Cleanup
      await this.cleanup();
      
      console.log('\n🎉 Integration test run completed successfully!');
      process.exit(testResults.success ? 0 : 1);
      
    } catch (error) {
      console.error('\n❌ Integration test run failed:', error.message);
      await this.cleanup();
      process.exit(1);
    }
  }

  async checkServer() {
    console.log(`🌐 Checking if server is running at ${BASE_URL}...`);
    
    try {
      const response = await fetch(`${BASE_URL}/api/health`, { timeout: 3000 });
      if (response.ok) {
        console.log('✅ Server is already running');
        this.serverStarted = true;
        return true;
      }
    } catch (error) {
      console.log('📡 Server not running, will start it automatically');
      return false;
    }
  }

  async startServer() {
    console.log('🏃 Starting development server...');
    
    return new Promise((resolve, reject) => {
      this.serverProcess = spawn('npm', ['run', 'dev'], {
        cwd: path.join(PROJECT_ROOT, 'frontend'),
        stdio: ['ignore', 'pipe', 'pipe'],
        detached: false
      });

      let output = '';
      let started = false;

      this.serverProcess.stdout.on('data', (data) => {
        output += data.toString();
        
        // Check if server is ready
        if (output.includes('✓ Ready in') && !started) {
          started = true;
          console.log('✅ Development server started');
          setTimeout(resolve, 2000); // Give server a moment to fully initialize
        }
      });

      this.serverProcess.stderr.on('data', (data) => {
        const message = data.toString();
        if (message.includes('Port 3000 is in use')) {
          console.log('📡 Using alternative port (3002)');
        }
      });

      this.serverProcess.on('error', (error) => {
        reject(new Error(`Failed to start server: ${error.message}`));
      });

      // Timeout after 60 seconds
      setTimeout(() => {
        if (!started) {
          reject(new Error('Server startup timed out'));
        }
      }, 60000);
    });
  }

  async runTests() {
    console.log('🧪 Running integration tests...\n');
    
    return new Promise((resolve, reject) => {
      const jestProcess = spawn('npx', [
        'jest',
        '--config', 'jest.integration.config.js',
        '--no-cache',
        '--runInBand'
      ], {
        cwd: PROJECT_ROOT,
        stdio: 'inherit',
        env: {
          ...process.env,
          TEST_BASE_URL: BASE_URL
        }
      });

      jestProcess.on('close', (code) => {
        const success = code === 0;
        resolve({
          success,
          exitCode: code
        });
      });

      jestProcess.on('error', (error) => {
        reject(new Error(`Test execution failed: ${error.message}`));
      });
    });
  }

  generateSummary(testResults) {
    console.log('\n📊 Test Run Summary');
    console.log('====================');
    console.log(`Status: ${testResults.success ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`Exit Code: ${testResults.exitCode}`);
    console.log(`Base URL: ${BASE_URL}`);
    console.log(`Timestamp: ${new Date().toISOString()}`);
    
    // Check for test report
    const reportPath = path.join(PROJECT_ROOT, 'tests/integration/reports/integration-test-report.html');
    if (fs.existsSync(reportPath)) {
      console.log(`📋 Test Report: file://${reportPath}`);
    }
  }

  async cleanup() {
    console.log('\n🧹 Cleaning up...');
    
    if (this.serverProcess && !this.serverStarted) {
      console.log('🛑 Stopping development server...');
      this.serverProcess.kill('SIGTERM');
      
      // Give server time to shut down gracefully
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      if (!this.serverProcess.killed) {
        this.serverProcess.kill('SIGKILL');
      }
    }
    
    console.log('✅ Cleanup completed');
  }
}

// Handle process termination
process.on('SIGINT', async () => {
  console.log('\n⚠️  Received interrupt signal, cleaning up...');
  const runner = new IntegrationTestRunner();
  await runner.cleanup();
  process.exit(1);
});

process.on('SIGTERM', async () => {
  console.log('\n⚠️  Received terminate signal, cleaning up...');
  const runner = new IntegrationTestRunner();
  await runner.cleanup();
  process.exit(1);
});

// Run tests if script is executed directly
if (require.main === module) {
  const runner = new IntegrationTestRunner();
  runner.run();
}

module.exports = IntegrationTestRunner;