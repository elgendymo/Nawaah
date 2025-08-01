import { PrismaClient } from '@prisma/client';
import { faker } from '@faker-js/faker';

const prisma = new PrismaClient();

const prayerFrequency = ['FIVE_TIMES_DAILY', 'REGULARLY', 'SOMETIMES', 'RARELY'];
const hijabView = ['OBLIGATORY', 'RECOMMENDED', 'PERSONAL_CHOICE', 'UNIMPORTANT'];
const educationLevel = ['HIGH_SCHOOL', 'BACHELORS', 'MASTERS', 'PHD', 'VOCATIONAL', 'OTHER'];
const smokingView = ['NEVER', 'SOCIALLY', 'REGULARLY', 'NO_PREFERENCE'];
const relocatePreference = ['YES', 'NO', 'WITHIN_CITY', 'WITHIN_COUNTRY'];

async function main() {
  console.log('Start seeding...');

  // Create 50 male profiles
  for (let i = 0; i < 50; i++) {
    await prisma.user.create({
      data: {
        email: faker.internet.email(),
        role: 'SEEKER',
        profile: {
          create: {
            firstName: faker.person.firstName('male'),
            lastName: faker.person.lastName('male'),
            age: faker.number.int({ min: 20, max: 60 }),
            gender: 'MALE',
            city: faker.location.city(),
            bio: faker.lorem.paragraph(),
            willingToRelocate: faker.helpers.arrayElement(relocatePreference),
            prayerFrequency: faker.helpers.arrayElement(prayerFrequency),
            hijabView: faker.helpers.arrayElement(hijabView),
            educationLevel: faker.helpers.arrayElement(educationLevel),
            smokingView: faker.helpers.arrayElement(smokingView),
            hasChildren: faker.datatype.boolean(),
            wantsChildren: faker.datatype.boolean(),
            deenRank: faker.number.int({ min: 1, max: 5 }),
            familyRank: faker.number.int({ min: 1, max: 5 }),
            careerRank: faker.number.int({ min: 1, max: 5 }),
            financialStabilityRank: faker.number.int({ min: 1, max: 5 }),
            lifestyleRank: faker.number.int({ min: 1, max: 5 }),
            isComplete: true,
            completedAt: new Date(),
          },
        },
      },
    });
  }

  // Create 50 female profiles
  for (let i = 0; i < 50; i++) {
    await prisma.user.create({
      data: {
        email: faker.internet.email(),
        role: 'SEEKER',
        profile: {
          create: {
            firstName: faker.person.firstName('female'),
            lastName: faker.person.lastName('female'),
            age: faker.number.int({ min: 20, max: 60 }),
            gender: 'FEMALE',
            city: faker.location.city(),
            bio: faker.lorem.paragraph(),
            willingToRelocate: faker.helpers.arrayElement(relocatePreference),
            prayerFrequency: faker.helpers.arrayElement(prayerFrequency),
            hijabView: faker.helpers.arrayElement(hijabView),
            educationLevel: faker.helpers.arrayElement(educationLevel),
            smokingView: faker.helpers.arrayElement(smokingView),
            hasChildren: faker.datatype.boolean(),
            wantsChildren: faker.datatype.boolean(),
            deenRank: faker.number.int({ min: 1, max: 5 }),
            familyRank: faker.number.int({ min: 1, max: 5 }),
            careerRank: faker.number.int({ min: 1, max: 5 }),
            financialStabilityRank: faker.number.int({ min: 1, max: 5 }),
            lifestyleRank: faker.number.int({ min: 1, max: 5 }),
            isComplete: true,
            completedAt: new Date(),
          },
        },
      },
    });
  }

  console.log('Seeding finished.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

