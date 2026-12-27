-- The app build each phone uses (#432), set at sign-in and on every refresh.
-- Null for sessions from before the app sent it.
ALTER TABLE "MobileSession" ADD COLUMN "appBuild" INTEGER;
