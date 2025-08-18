/**
 * Custom test sequencer to run tests in specific order
 */

const Sequencer = require('@jest/test-sequencer').default;

class IntegrationTestSequencer extends Sequencer {
  sort(tests) {
    // Run happy path first, then sad path
    const sortedTests = tests.sort((testA, testB) => {
      const pathA = testA.path;
      const pathB = testB.path;
      
      // Happy path tests first
      if (pathA.includes('happy-path') && !pathB.includes('happy-path')) {
        return -1;
      }
      if (!pathA.includes('happy-path') && pathB.includes('happy-path')) {
        return 1;
      }
      
      // Then sad path tests
      if (pathA.includes('sad-path') && !pathB.includes('sad-path')) {
        return -1;
      }
      if (!pathA.includes('sad-path') && pathB.includes('sad-path')) {
        return 1;
      }
      
      // Default alphabetical order
      return pathA.localeCompare(pathB);
    });
    
    return sortedTests;
  }
}

module.exports = IntegrationTestSequencer;