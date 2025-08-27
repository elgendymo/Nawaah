/*
  Warnings:

  - You are about to drop the column `communityPoolId` on the `access_codes` table. All the data in the column will be lost.
  - You are about to drop the column `createdAt` on the `access_codes` table. All the data in the column will be lost.
  - You are about to drop the column `isUsed` on the `access_codes` table. All the data in the column will be lost.
  - You are about to drop the column `usedAt` on the `access_codes` table. All the data in the column will be lost.
  - You are about to drop the column `createdAt` on the `community_pools` table. All the data in the column will be lost.
  - You are about to drop the column `isActive` on the `community_pools` table. All the data in the column will be lost.
  - You are about to drop the column `organizerEmail` on the `community_pools` table. All the data in the column will be lost.
  - You are about to drop the column `organizerName` on the `community_pools` table. All the data in the column will be lost.
  - You are about to drop the column `updatedAt` on the `community_pools` table. All the data in the column will be lost.
  - You are about to drop the column `createdAt` on the `match_decisions` table. All the data in the column will be lost.
  - You are about to drop the column `matchId` on the `match_decisions` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `match_decisions` table. All the data in the column will be lost.
  - You are about to drop the column `candidateId` on the `matches` table. All the data in the column will be lost.
  - You are about to drop the column `communityPoolId` on the `matches` table. All the data in the column will be lost.
  - You are about to drop the column `compatibilityScore` on the `matches` table. All the data in the column will be lost.
  - You are about to drop the column `createdAt` on the `matches` table. All the data in the column will be lost.
  - You are about to drop the column `matchRound` on the `matches` table. All the data in the column will be lost.
  - You are about to drop the column `seekerId` on the `matches` table. All the data in the column will be lost.
  - You are about to drop the column `updatedAt` on the `matches` table. All the data in the column will be lost.
  - You are about to drop the column `careerRank` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `completedAt` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `createdAt` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `deenRank` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `educationLevel` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `familyRank` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `financialStabilityRank` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `firstName` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `hasChildren` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `hijabView` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `isComplete` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `lastName` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `lifestyleRank` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `prayerFrequency` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `smokingView` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `updatedAt` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `wantsChildren` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `willingToRelocate` on the `profiles` table. All the data in the column will be lost.
  - You are about to drop the column `accessCodeId` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `communityPoolId` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `createdAt` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `isActive` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `updatedAt` on the `users` table. All the data in the column will be lost.
  - Added the required column `organizer_email` to the `community_pools` table without a default value. This is not possible if the table is not empty.
  - Added the required column `organizer_name` to the `community_pools` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updated_at` to the `community_pools` table without a default value. This is not possible if the table is not empty.
  - Added the required column `match_id` to the `match_decisions` table without a default value. This is not possible if the table is not empty.
  - Added the required column `user_id` to the `match_decisions` table without a default value. This is not possible if the table is not empty.
  - Added the required column `candidate_id` to the `matches` table without a default value. This is not possible if the table is not empty.
  - Added the required column `community_pool_id` to the `matches` table without a default value. This is not possible if the table is not empty.
  - Added the required column `compatibility_score` to the `matches` table without a default value. This is not possible if the table is not empty.
  - Added the required column `seeker_id` to the `matches` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updated_at` to the `matches` table without a default value. This is not possible if the table is not empty.
  - Added the required column `career_rank` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `deen_rank` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `education_level` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `family_rank` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `financial_stability_rank` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `first_name` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `has_children` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `hijab_view` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `last_name` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `lifestyle_rank` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `prayer_frequency` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `smoking_view` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updated_at` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `user_id` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `wants_children` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `willing_to_relocate` to the `profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updated_at` to the `users` table without a default value. This is not possible if the table is not empty.

*/
-- CreateTable
CREATE TABLE "partner_preferences" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "accept_cities" TEXT,
    "accept_relocate" TEXT,
    "accept_prayer" TEXT,
    "accept_education" TEXT,
    "accept_smoking" TEXT,
    "accept_has_children" TEXT,
    "accept_wants_children" TEXT,
    "age_min" INTEGER,
    "age_max" INTEGER,
    "importance_overrides" TEXT,
    "deal_breakers" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "partner_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "match_runs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "community_pool_id" TEXT NOT NULL,
    "match_round" INTEGER NOT NULL,
    "triggered_by" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "match_explanations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "match_id" TEXT NOT NULL,
    "reasons" TEXT NOT NULL,
    "penalties" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "match_explanations_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_access_codes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "is_used" BOOLEAN NOT NULL DEFAULT false,
    "community_pool_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "used_at" DATETIME,
    CONSTRAINT "access_codes_community_pool_id_fkey" FOREIGN KEY ("community_pool_id") REFERENCES "community_pools" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_access_codes" ("code", "id") SELECT "code", "id" FROM "access_codes";
DROP TABLE "access_codes";
ALTER TABLE "new_access_codes" RENAME TO "access_codes";
CREATE UNIQUE INDEX "access_codes_code_key" ON "access_codes"("code");
CREATE TABLE "new_community_pools" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "location" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "organizer_name" TEXT NOT NULL,
    "organizer_email" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);
INSERT INTO "new_community_pools" ("description", "id", "location", "name") SELECT "description", "id", "location", "name" FROM "community_pools";
DROP TABLE "community_pools";
ALTER TABLE "new_community_pools" RENAME TO "community_pools";
CREATE TABLE "new_match_decisions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "match_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "decision" TEXT NOT NULL,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "match_decisions_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "match_decisions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_match_decisions" ("decision", "id", "notes") SELECT "decision", "id", "notes" FROM "match_decisions";
DROP TABLE "match_decisions";
ALTER TABLE "new_match_decisions" RENAME TO "match_decisions";
CREATE UNIQUE INDEX "match_decisions_match_id_user_id_key" ON "match_decisions"("match_id", "user_id");
CREATE TABLE "new_matches" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "status" TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
    "seeker_id" TEXT NOT NULL,
    "candidate_id" TEXT NOT NULL,
    "community_pool_id" TEXT NOT NULL,
    "compatibility_score" REAL NOT NULL,
    "compatibility_score_pct" INTEGER,
    "match_round" INTEGER NOT NULL DEFAULT 1,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "matches_seeker_id_fkey" FOREIGN KEY ("seeker_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "matches_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "matches_community_pool_id_fkey" FOREIGN KEY ("community_pool_id") REFERENCES "community_pools" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_matches" ("id", "status") SELECT "id", "status" FROM "matches";
DROP TABLE "matches";
ALTER TABLE "new_matches" RENAME TO "matches";
CREATE UNIQUE INDEX "matches_seeker_id_candidate_id_match_round_key" ON "matches"("seeker_id", "candidate_id", "match_round");
CREATE TABLE "new_profiles" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "age" INTEGER NOT NULL,
    "gender" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "bio" TEXT,
    "willing_to_relocate" TEXT NOT NULL,
    "prayer_frequency" TEXT NOT NULL,
    "hijab_view" TEXT NOT NULL,
    "education_level" TEXT NOT NULL,
    "smoking_view" TEXT NOT NULL,
    "has_children" BOOLEAN NOT NULL,
    "wants_children" BOOLEAN NOT NULL,
    "deen_rank" INTEGER NOT NULL,
    "family_rank" INTEGER NOT NULL,
    "career_rank" INTEGER NOT NULL,
    "financial_stability_rank" INTEGER NOT NULL,
    "lifestyle_rank" INTEGER NOT NULL,
    "is_complete" BOOLEAN NOT NULL DEFAULT false,
    "completed_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_profiles" ("age", "bio", "city", "gender", "id") SELECT "age", "bio", "city", "gender", "id" FROM "profiles";
DROP TABLE "profiles";
ALTER TABLE "new_profiles" RENAME TO "profiles";
CREATE UNIQUE INDEX "profiles_user_id_key" ON "profiles"("user_id");
CREATE TABLE "new_users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'SEEKER',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "community_pool_id" TEXT,
    "access_code_id" TEXT,
    CONSTRAINT "users_community_pool_id_fkey" FOREIGN KEY ("community_pool_id") REFERENCES "community_pools" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "users_access_code_id_fkey" FOREIGN KEY ("access_code_id") REFERENCES "access_codes" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_users" ("email", "id", "role") SELECT "email", "id", "role" FROM "users";
DROP TABLE "users";
ALTER TABLE "new_users" RENAME TO "users";
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "partner_preferences_user_id_key" ON "partner_preferences"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "match_explanations_match_id_key" ON "match_explanations"("match_id");
