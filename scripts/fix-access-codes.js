const { PrismaClient } = require('@prisma/client');

async function resetAccessCodes() {
  const prisma = new PrismaClient();

  try {
    console.log('🔄 Resetting access codes...');

    // Clear existing access codes
    await prisma.accessCode.deleteMany();
    console.log('✅ Cleared existing access codes');

    // Check if community pools exist
    let pools = await prisma.communityPool.findMany();

    if (pools.length === 0) {
      console.log('Creating community pools...');

      await prisma.communityPool.create({
        data: {
          name: 'Amsterdam Muslim Professionals',
          description: 'Professional Muslim community in Amsterdam',
          location: 'Amsterdam',
          organizerName: 'Test Organizer',
          organizerEmail: 'organizer@nawaah.local',
          isActive: true
        }
      });

      await prisma.communityPool.create({
        data: {
          name: 'London Islamic Society Alumni',
          description: 'Alumni network of London Islamic Society',
          location: 'London',
          organizerName: 'Test Organizer 2',
          organizerEmail: 'organizer2@nawaah.local',
          isActive: true
        }
      });

      pools = await prisma.communityPool.findMany();
      console.log('✅ Created community pools');
    }

    // Create fresh access codes
    const accessCodes = [
      { code: 'AMP2024', poolId: pools[0].id },
      { code: 'LIS2024', poolId: pools[1]?.id || pools[0].id },
      { code: 'DEMO001', poolId: pools[0].id },
      { code: 'DEMO002', poolId: pools[1]?.id || pools[0].id },
      { code: 'TEST123', poolId: pools[0].id },
      { code: 'TEST001', poolId: pools[0].id },
      { code: 'TEST002', poolId: pools[0].id },
      { code: 'TEST003', poolId: pools[0].id }
    ];

    for (const { code, poolId } of accessCodes) {
      await prisma.accessCode.create({
        data: {
          code,
          communityPoolId: poolId,
          isUsed: false
        }
      });
    }

    console.log('✅ Created fresh access codes:');
    console.log('   - AMP2024 (Amsterdam Muslim Professionals)');
    console.log('   - LIS2024 (London Islamic Society Alumni)');
    console.log('   - DEMO001, DEMO002, TEST123 (Demo codes)');
    console.log('   - TEST001, TEST002, TEST003 (Test codes for matching flow)');
    console.log('');
    console.log('🎉 You can now use any of these codes to test!');

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

resetAccessCodes();
