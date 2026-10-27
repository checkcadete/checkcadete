-- AlterTable
ALTER TABLE "User" ADD COLUMN     "intraAccessTokenEncrypted" TEXT,
ADD COLUMN     "intraRefreshTokenEncrypted" TEXT,
ADD COLUMN     "intraTokenExpiresAt" TIMESTAMP(3);
