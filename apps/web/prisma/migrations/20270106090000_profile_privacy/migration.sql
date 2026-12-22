-- Profile visibility (#317): hide my communities, posts and comments from my profile.

-- AlterTable
ALTER TABLE "UserPreference" ADD COLUMN     "hideCommunities" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "hidePosts" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "hideComments" BOOLEAN NOT NULL DEFAULT false;
