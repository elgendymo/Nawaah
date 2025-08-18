// Temporary ESLint configuration to suppress non-critical warnings during security fixes
module.exports = {
  extends: ['./.eslintrc.security.js'],
  rules: {
    // Temporarily suppress console warnings for development/testing files
    'no-console': ['warn'],

    // Focus on critical security issues first
    'security/detect-object-injection': 'error',
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/no-unsafe-assignment': 'error',
    '@typescript-eslint/no-unsafe-member-access': 'error',
    '@typescript-eslint/no-unsafe-call': 'error',
    '@typescript-eslint/no-unsafe-return': 'error',

    // Temporarily relax accessibility rules for security focus
    'jsx-a11y/label-has-associated-control': 'warn',
    'react/no-unescaped-entities': 'warn',

    // Keep unused vars as warnings for now
    '@typescript-eslint/no-unused-vars': 'warn',
  }
};

