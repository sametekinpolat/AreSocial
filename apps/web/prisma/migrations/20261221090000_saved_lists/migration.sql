-- Saved lists, newest first (#108).

-- CreateIndex
CREATE INDEX "SavedPost_userId_savedAt_idx" ON "SavedPost"("userId", "savedAt" DESC);

-- CreateIndex
CREATE INDEX "SavedComment_userId_savedAt_idx" ON "SavedComment"("userId", "savedAt" DESC);
