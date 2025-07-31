import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: 'file:./test.db'
    }
  }
});

export const setupTestDatabase = async () => {
  // Create test database schema
  await prisma.$executeRaw`PRAGMA foreign_keys = ON`;

  // Clean any existing data
  await cleanupTestDatabase();

  // Seed test data
  await seedTestData();
};

export const cleanupTestDatabase = async () => {
  const tablenames = await prisma.$queryRaw<Array<{ name: string }>>`
    SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';
  `;

  for (const { name } of tablenames) {
    await prisma.$executeRawUnsafe(`DELETE FROM ${name};`);
  }
};

export const seedTestData = async () => {
  // Create test community pool
  const testPool = await prisma.communityPool.create({
    data: {
      id: 'test-pool-id',
      name: 'Test Community',
      description: 'Test community for security testing',
      location: 'Test City',
      organizerName: 'Test Organizer',
      organizerEmail: 'organizer@test.com',
      isActive: true
    }
  });

  // Create test access codes
  await prisma.accessCode.createMany({
    data: [
      {
        code: 'TEST123',
        communityPoolId: testPool.id,
        isUsed: false
      },
      {
        code: 'USED123',
        communityPoolId: testPool.id,
        isUsed: true
      }
    ]
  });

  // Create test users
  const testUser = await prisma.user.create({
    data: {
      id: 'test-user-id',
      email: 'test@test.com',
      role: 'USER',
      isActive: true,
      communityPoolId: testPool.id
    }
  });

  // Create test profile
  await prisma.profile.create({
    data: {
      userId: testUser.id,
      firstName: 'Test',
      lastName: 'User',
      age: 25,
      gender: 'MALE',
      city: 'Test City',
      bio: 'Test bio',
      willingToRelocate: 'YES',
      prayerFrequency: '5_TIMES',
      hijabView: 'FLEXIBLE',
      educationLevel: 'BACHELORS',
      smokingView: 'NEVER',
      hasChildren: false,
      wantsChildren: true,
      deenRank: 1,
      familyRank: 2,
      careerRank: 3,
      financialStabilityRank: 4,
      lifestyleRank: 5,
      isComplete: true,
      completedAt: new Date()
    }
  });
};

export const createTestJWT = () => {
  // Mock JWT creation for testing
  return 'test-jwt-token';
};

export const mockAuthenticatedRequest = (request: any, userId: string = 'test-user-id') => {
  return request.set('Authorization', `Bearer ${createTestJWT()}`);
};
