import { PrismaClient } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Create Community Pools
  const amsterdamPool = await prisma.communityPool.create({
    data: {
      id: uuidv4(),
      name: 'Amsterdam Muslim Professionals',
      description: 'A community for young Muslim professionals in Amsterdam',
      location: 'Amsterdam, Netherlands',
      organizerName: 'Ahmad Hassan',
      organizerEmail: 'ahmad@amstermusimpro.nl',
      isActive: true
    }
  });

  const londonPool = await prisma.communityPool.create({
    data: {
      id: uuidv4(),
      name: 'London Islamic Society Alumni',
      description: 'Alumni network of London Islamic Society',
      location: 'London, UK',
      organizerName: 'Fatima Ali',
      organizerEmail: 'fatima@londonislamic.org',
      isActive: true
    }
  });

  console.log('✅ Created community pools');

  // Create Access Codes
  const accessCodes = [
    { code: 'AMP2024', poolId: amsterdamPool.id },
    { code: 'LIS2024', poolId: londonPool.id },
    { code: 'DEMO001', poolId: amsterdamPool.id },
    { code: 'DEMO002', poolId: londonPool.id },
    { code: 'TEST123', poolId: amsterdamPool.id }
  ];

  for (const codeData of accessCodes) {
    await prisma.accessCode.upsert({
      where: { code: codeData.code },
      update: {
        communityPoolId: codeData.poolId,
        isUsed: false
      },
      create: {
        code: codeData.code,
        communityPoolId: codeData.poolId,
        isUsed: false
      }
    });
  }

  console.log('✅ Created access codes');

  // Create sample users with profiles
  const sampleUsers = [
    // Amsterdam Pool - Males
    {
      email: 'omar.hassan@email.com',
      poolId: amsterdamPool.id,
      profile: {
        firstName: 'Omar',
        lastName: 'Hassan',
        age: 28,
        gender: 'MALE',
        city: 'Amsterdam',
        bio: 'Software engineer passionate about technology and community service. Love hiking and reading Islamic literature.',
        willingToRelocate: 'WITHIN_COUNTRY',
        prayerFrequency: 'FIVE_TIMES_DAILY',
        hijabView: 'OBLIGATORY',
        educationLevel: 'MASTERS',
        smokingView: 'NEVER',
        hasChildren: false,
        wantsChildren: true,
        deenRank: 1,
        familyRank: 2,
        careerRank: 3,
        financialStabilityRank: 4,
        lifestyleRank: 5,
        isComplete: true
      }
    },
    {
      email: 'ahmed.malik@email.com',
      poolId: amsterdamPool.id,
      profile: {
        firstName: 'Ahmed',
        lastName: 'Malik',
        age: 32,
        gender: 'MALE',
        city: 'Amsterdam',
        bio: 'Medical doctor working in pediatrics. Enjoy volunteering at the local mosque and playing football.',
        willingToRelocate: 'YES',
        prayerFrequency: 'FIVE_TIMES_DAILY',
        hijabView: 'OBLIGATORY',
        educationLevel: 'PHD',
        smokingView: 'NEVER',
        hasChildren: false,
        wantsChildren: true,
        deenRank: 1,
        familyRank: 3,
        careerRank: 2,
        financialStabilityRank: 4,
        lifestyleRank: 5,
        isComplete: true
      }
    },
    // Amsterdam Pool - Females
    {
      email: 'aisha.rahman@email.com',
      poolId: amsterdamPool.id,
      profile: {
        firstName: 'Aisha',
        lastName: 'Rahman',
        age: 26,
        gender: 'FEMALE',
        city: 'Amsterdam',
        bio: 'Teacher and part-time Islamic studies student. Love cooking, reading, and spending time with family.',
        willingToRelocate: 'WITHIN_CITY',
        prayerFrequency: 'FIVE_TIMES_DAILY',
        hijabView: 'OBLIGATORY',
        educationLevel: 'BACHELORS',
        smokingView: 'NEVER',
        hasChildren: false,
        wantsChildren: true,
        deenRank: 1,
        familyRank: 2,
        careerRank: 4,
        financialStabilityRank: 3,
        lifestyleRank: 5,
        isComplete: true
      }
    },
    {
      email: 'mariam.abdullah@email.com',
      poolId: amsterdamPool.id,
      profile: {
        firstName: 'Mariam',
        lastName: 'Abdullah',
        age: 29,
        gender: 'FEMALE',
        city: 'Amsterdam',
        bio: 'Marketing professional with a passion for community outreach and social work.',
        willingToRelocate: 'WITHIN_COUNTRY',
        prayerFrequency: 'REGULARLY',
        hijabView: 'RECOMMENDED',
        educationLevel: 'MASTERS',
        smokingView: 'NEVER',
        hasChildren: false,
        wantsChildren: true,
        deenRank: 2,
        familyRank: 1,
        careerRank: 3,
        financialStabilityRank: 4,
        lifestyleRank: 5,
        isComplete: true
      }
    }
  ];

  for (const userData of sampleUsers) {
    const user = await prisma.user.create({
      data: {
        email: userData.email,
        communityPoolId: userData.poolId,
        role: 'SEEKER'
      }
    });

    await prisma.profile.create({
      data: {
        ...userData.profile,
        userId: user.id,
        completedAt: new Date()
      }
    });
  }

  console.log('✅ Created sample users and profiles');

  console.log('🎉 Database seeded successfully!');
  console.log('\n📝 Sample Access Codes:');
  console.log('- AMP2024 (Amsterdam Muslim Professionals)');
  console.log('- LIS2024 (London Islamic Society Alumni)');
  console.log('- DEMO001, DEMO002, TEST123 (Demo codes)');
  console.log('\n👤 Sample User Emails:');
  console.log('- omar.hassan@email.com');
  console.log('- ahmed.malik@email.com');
  console.log('- aisha.rahman@email.com');
  console.log('- mariam.abdullah@email.com');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
