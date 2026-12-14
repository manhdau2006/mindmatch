-- CreateEnum
CREATE TYPE "TeachingMode" AS ENUM ('online', 'offline', 'hybrid');

-- CreateEnum
CREATE TYPE "PreferredMode" AS ENUM ('online', 'offline', 'hybrid', 'any');

-- CreateEnum
CREATE TYPE "InteractionAction" AS ENUM ('like', 'pass', 'superlike');

-- CreateEnum
CREATE TYPE "MentoringStatus" AS ENUM ('active', 'paused', 'completed');

-- CreateTable
CREATE TABLE "tutor_profiles" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "headline" TEXT NOT NULL DEFAULT '',
    "bio" TEXT NOT NULL DEFAULT '',
    "subjects" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "levels" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "teachingMode" "TeachingMode" NOT NULL DEFAULT 'online',
    "location" TEXT,
    "hourlyRate" INTEGER NOT NULL DEFAULT 150000,
    "experienceYears" INTEGER NOT NULL DEFAULT 1,
    "languages" TEXT[] DEFAULT ARRAY['Tiếng Việt']::TEXT[],
    "availableSlots" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
    "reviewCount" INTEGER NOT NULL DEFAULT 0,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tutor_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mentee_preferences" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "subjects" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "level" TEXT NOT NULL DEFAULT 'beginner',
    "learningGoals" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "goalDescription" TEXT NOT NULL DEFAULT '',
    "preferredMode" "PreferredMode" NOT NULL DEFAULT 'any',
    "location" TEXT,
    "maxBudget" INTEGER,
    "minExperienceYears" INTEGER NOT NULL DEFAULT 0,
    "languages" TEXT[] DEFAULT ARRAY['Tiếng Việt']::TEXT[],
    "preferredSlots" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sessionsPerWeek" INTEGER NOT NULL DEFAULT 2,
    "weights" JSONB NOT NULL DEFAULT '{"subject":35,"budget":20,"schedule":20,"mode":15,"experience":10}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mentee_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_interactions" (
    "id" SERIAL NOT NULL,
    "fromUserId" INTEGER NOT NULL,
    "toUserId" INTEGER NOT NULL,
    "action" "InteractionAction" NOT NULL,
    "introMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "match_interactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "matches" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "tutorId" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "source" TEXT NOT NULL DEFAULT 'matcher',
    "status" "MentoringStatus" NOT NULL DEFAULT 'active',
    "matchScore" INTEGER NOT NULL DEFAULT 0,
    "mentorNotes" TEXT NOT NULL DEFAULT '',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "matchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mentee_goals" (
    "id" SERIAL NOT NULL,
    "matchId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "targetDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mentee_goals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tutor_profiles_userId_key" ON "tutor_profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "mentee_preferences_userId_key" ON "mentee_preferences"("userId");

-- CreateIndex
CREATE INDEX "match_interactions_toUserId_action_idx" ON "match_interactions"("toUserId", "action");

-- CreateIndex
CREATE UNIQUE INDEX "match_interactions_fromUserId_toUserId_key" ON "match_interactions"("fromUserId", "toUserId");

-- CreateIndex
CREATE INDEX "matches_tutorId_active_idx" ON "matches"("tutorId", "active");

-- CreateIndex
CREATE INDEX "matches_studentId_active_idx" ON "matches"("studentId", "active");

-- CreateIndex
CREATE UNIQUE INDEX "matches_studentId_tutorId_key" ON "matches"("studentId", "tutorId");

-- CreateIndex
CREATE INDEX "mentee_goals_matchId_idx" ON "mentee_goals"("matchId");

-- AddForeignKey
ALTER TABLE "tutor_profiles" ADD CONSTRAINT "tutor_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentee_preferences" ADD CONSTRAINT "mentee_preferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_interactions" ADD CONSTRAINT "match_interactions_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_interactions" ADD CONSTRAINT "match_interactions_toUserId_fkey" FOREIGN KEY ("toUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_tutorId_fkey" FOREIGN KEY ("tutorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentee_goals" ADD CONSTRAINT "mentee_goals_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
