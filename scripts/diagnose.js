// Simple test script to diagnose backend server issues
console.log('🔍 Starting backend diagnostics...');

try {
  console.log('1. Testing Node.js...');
  console.log('   Node version:', process.version);

  console.log('2. Testing environment loading...');
  require('dotenv').config();
  console.log('   Environment loaded ✅');

  console.log('3. Checking environment variables...');
  console.log('   DATABASE_URL:', process.env.DATABASE_URL ? '✅ Set' : '❌ Not Set');
  console.log('   JWT_SECRET:', process.env.JWT_SECRET ? '✅ Set' : '❌ Not Set');
  console.log('   PORT:', process.env.PORT || '3001');

  console.log('4. Testing Prisma client...');
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();
  console.log('   Prisma client created ✅');

  console.log('5. Testing database connection...');
  prisma.$connect().then(() => {
    console.log('   Database connection successful ✅');
    prisma.$disconnect();
    console.log('🎉 All diagnostics passed! Server should work.');
  }).catch((error) => {
    console.log('   ❌ Database connection failed:', error.message);
    process.exit(1);
  });

} catch (error) {
  console.log('❌ Error during diagnostics:', error.message);
  console.log('   Stack:', error.stack);
  process.exit(1);
}
