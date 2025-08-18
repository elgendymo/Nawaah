/**
 * Global teardown for integration tests
 */

module.exports = async () => {
  console.log('\n🧹 Cleaning up after integration tests...');
  
  try {
    // Add any cleanup logic here if needed
    // For now, we'll just log completion
    
    console.log('✅ Integration test cleanup complete');
    console.log(`📊 Test run completed at: ${new Date().toISOString()}`);
    
  } catch (error) {
    console.error('❌ Error during test cleanup:', error.message);
  }
};