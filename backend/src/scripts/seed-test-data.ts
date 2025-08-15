import { PrismaClient } from '@prisma/client';
import { faker } from '@faker-js/faker';

const prisma = new PrismaClient();

// Sample data arrays for realistic profiles
const cities = [
  'Cairo', 'Alexandria', 'Giza', 'London', 'Manchester', 'Birmingham',
  'New York', 'Los Angeles', 'Chicago', 'Toronto', 'Vancouver', 'Montreal',
  'Dubai', 'Abu Dhabi', 'Riyadh', 'Jeddah', 'Doha', 'Kuwait City'
];

const maleFirstNames = [
  'Ahmed', 'Mohamed', 'Omar', 'Youssef', 'Ali', 'Mahmoud', 'Hassan', 'Khaled',
  'Abdullah', 'Ibrahim', 'Mostafa', 'Amr', 'Tamer', 'Sherif', 'Eslam', 'Karim',
  'Adam', 'Zain', 'Hamza', 'Tariq', 'Nasser', 'Sami', 'Waleed', 'Fares'
];

const femaleFirstNames = [
  'Fatima', 'Aisha', 'Maryam', 'Khadija', 'Zeinab', 'Nour', 'Yasmin', 'Hala',
  'Dina', 'Rana', 'Sara', 'Nada', 'Reem', 'Layla', 'Amina', 'Salma',
  'Malak', 'Heba', 'Noha', 'Aya', 'Marwa', 'Radwa', 'Eman', 'Hanan'
];

const lastNames = [
  'Ahmed', 'Mohamed', 'Hassan', 'Ali', 'Mahmoud', 'Ibrahim', 'Abdullah',
  'Omar', 'Youssef', 'Mostafa', 'Khaled', 'Amr', 'Sherif', 'Tamer',
  'Al-Rashid', 'Al-Hassan', 'Al-Mahmoud', 'Al-Omar', 'Al-Ali', 'Al-Nasser'
];

const educationLevels = ['HIGH_SCHOOL', 'BACHELORS', 'MASTERS', 'PHD', 'VOCATIONAL'];
const prayerFrequencies = ['FIVE_TIMES_DAILY', 'REGULARLY', 'SOMETIMES'];
const hijabViews = ['OBLIGATORY', 'RECOMMENDED', 'PERSONAL_CHOICE'];
const smokingViews = ['NEVER', 'SOCIALLY'];
const relocatePreferences = ['YES', 'NO', 'WITHIN_CITY', 'WITHIN_COUNTRY'];

function getRandomElement<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

function getRandomRanking(): number[] {
  const ranks = [1, 2, 3, 4, 5];
  // Shuffle array
  for (let i = ranks.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ranks[i], ranks[j]] = [ranks[j], ranks[i]];
  }
  return ranks;
}

function generateBio(firstName: string, gender: string, city: string, education: string): string {
  const bios = [
    `Assalamu alaikum! I'm ${firstName}, a practicing Muslim living in ${city}. I value family, faith, and personal growth. Looking for someone who shares similar values and is ready for a meaningful relationship.`,
    `Peace be upon you. ${firstName} here, based in ${city}. I believe in living a balanced life between deen and dunya. Education and continuous learning are important to me. Seeking a compatible life partner.`,
    `Greetings! I'm ${firstName}, a ${education.toLowerCase().replace('_', ' ')} graduate from ${city}. I enjoy reading, traveling, and spending time with family. Looking for someone genuine and family-oriented.`,
    `Hello! ${firstName} from ${city}. I'm passionate about my faith and career. Love cooking, nature walks, and meaningful conversations. Hoping to find someone who appreciates the simple joys in life.`
  ];
  return getRandomElement(bios);
}

async function createCommunityPool() {
  const pool = await prisma.communityPool.create({
    data: {
      name: 'Global Muslim Community',
      description: 'A diverse community pool for practicing Muslims worldwide seeking marriage',
      location: 'Global',
      organizerName: 'Community Organizer',
      organizerEmail: 'organizer@nawaah.com',
      isActive: true
    }
  });
  console.log('✅ Created community pool:', pool.name);
  return pool;
}

async function createTestUsers(communityPoolId: string) {
  console.log('🔄 Creating 100 test users (50 men, 50 women)...');

  const users = [];

  // Create 50 male users
  for (let i = 0; i < 50; i++) {
    const firstName = getRandomElement(maleFirstNames);
    const lastName = getRandomElement(lastNames);
    const city = getRandomElement(cities);
    const education = getRandomElement(educationLevels);
    const age = faker.number.int({ min: 22, max: 40 });
    const rankings = getRandomRanking();

    const user = await prisma.user.create({
      data: {
        email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${i}@example.com`,
        role: 'SEEKER',
        communityPoolId,
        profile: {
          create: {
            firstName,
            lastName,
            age,
            gender: 'MALE',
            city,
            bio: generateBio(firstName, 'MALE', city, education),
            willingToRelocate: getRandomElement(relocatePreferences),
            prayerFrequency: getRandomElement(prayerFrequencies),
            hijabView: getRandomElement(hijabViews),
            educationLevel: education,
            smokingView: getRandomElement(smokingViews),
            hasChildren: faker.datatype.boolean(0.2), // 20% chance
            wantsChildren: faker.datatype.boolean(0.8), // 80% chance
            deenRank: rankings[0],
            familyRank: rankings[1],
            careerRank: rankings[2],
            financialStabilityRank: rankings[3],
            lifestyleRank: rankings[4],
            isComplete: true,
            completedAt: faker.date.recent({ days: 30 })
          }
        }
      },
      include: { profile: true }
    });

    users.push(user);
    if ((i + 1) % 10 === 0) {
      console.log(`   Created ${i + 1}/50 male users`);
    }
  }

  // Create 50 female users
  for (let i = 0; i < 50; i++) {
    const firstName = getRandomElement(femaleFirstNames);
    const lastName = getRandomElement(lastNames);
    const city = getRandomElement(cities);
    const education = getRandomElement(educationLevels);
    const age = faker.number.int({ min: 20, max: 35 });
    const rankings = getRandomRanking();

    const user = await prisma.user.create({
      data: {
        email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${i}@example.com`,
        role: 'SEEKER',
        communityPoolId,
        profile: {
          create: {
            firstName,
            lastName,
            age,
            gender: 'FEMALE',
            city,
            bio: generateBio(firstName, 'FEMALE', city, education),
            willingToRelocate: getRandomElement(relocatePreferences),
            prayerFrequency: getRandomElement(prayerFrequencies),
            hijabView: getRandomElement(hijabViews),
            educationLevel: education,
            smokingView: getRandomElement(smokingViews),
            hasChildren: faker.datatype.boolean(0.15), // 15% chance
            wantsChildren: faker.datatype.boolean(0.9), // 90% chance
            deenRank: rankings[0],
            familyRank: rankings[1],
            careerRank: rankings[2],
            financialStabilityRank: rankings[3],
            lifestyleRank: rankings[4],
            isComplete: true,
            completedAt: faker.date.recent({ days: 30 })
          }
        }
      },
      include: { profile: true }
    });

    users.push(user);
    if ((i + 1) % 10 === 0) {
      console.log(`   Created ${i + 1}/50 female users`);
    }
  }

  console.log('✅ Created 100 test users with complete profiles');
  return users;
}

async function createAccessCodes(communityPoolId: string) {
  console.log('🔄 Creating access codes...');

  const accessCodes = [];

  // Create 20 access codes for new signups
  for (let i = 0; i < 20; i++) {
    const code = `WELCOME${String(i + 1).padStart(3, '0')}`;

    const accessCode = await prisma.accessCode.create({
      data: {
        code,
        isUsed: false,
        communityPoolId
      }
    });

    accessCodes.push(accessCode);
  }

  console.log('✅ Created 20 access codes for new signups');
  return accessCodes;
}

async function createSampleMatches(
  users: Array<{ id: string; profile: { gender: string } | null }>,
  communityPoolId: string
) {
  console.log('🔄 Creating sample matches...');

  // Filter out users without profiles and ensure gender is available
  const usersWithProfiles = users.filter(u => u.profile !== null && (u.profile.gender === 'MALE' || u.profile.gender === 'FEMALE')) as Array<{ id: string; profile: { gender: 'MALE' | 'FEMALE' } }>;
  
  const maleUsers = usersWithProfiles.filter(u => u.profile.gender === 'MALE');
  const femaleUsers = usersWithProfiles.filter(u => u.profile.gender === 'FEMALE');

  // Create some sample matches
  for (let i = 0; i < 10; i++) {
    const seeker = getRandomElement(femaleUsers);
    const candidate = getRandomElement(maleUsers);

    await prisma.match.create({
      data: {
        seekerId: seeker.id,
        candidateId: candidate.id,
        communityPoolId,
        compatibilityScore: faker.number.float({ min: 0.1, max: 0.9, fractionDigits: 2 }),
        status: getRandomElement(['PENDING_REVIEW', 'INTEREST_SHOWN', 'MUTUAL_INTEREST']),
        matchRound: 1
      }
    });
  }

  console.log('✅ Created 10 sample matches');
}

async function main() {
  try {
    console.log('🚀 Starting database seeding...');

    // Create community pool
    const communityPool = await createCommunityPool();

    // Create test users
    const users = await createTestUsers(communityPool.id);

    // Create access codes
    const accessCodes = await createAccessCodes(communityPool.id);

    // Create sample matches
    await createSampleMatches(users, communityPool.id);

    console.log('\n🎉 Database seeding completed successfully!');
    console.log('\n📊 Summary:');
    console.log(`   • 1 Community Pool: ${communityPool.name}`);
    console.log(`   • 100 Users: 50 men, 50 women with complete profiles`);
    console.log(`   • 20 Access Codes for new signups`);
    console.log(`   • 10 Sample matches`);

    console.log('\n🔑 Access Codes for New Signups:');
    accessCodes.forEach((code, index) => {
      console.log(`   ${index + 1}. ${code.code}`);
    });

  } catch (error) {
    console.error('❌ Error during seeding:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
