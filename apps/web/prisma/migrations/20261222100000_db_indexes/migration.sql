-- Indexes for the queries every page runs (#197).
--
-- Postgres doesn't index foreign keys by itself, so besides the hot reads
-- (unread badge, feeds, profiles, member counts, upcoming events, blocks)
-- this also covers the child tables that `onDelete: Cascade` scans when a
-- user, post, comment or community is deleted.
--
-- Plain CREATE INDEX: fine while tables are small. Once there is production
-- data, run these by hand with CREATE INDEX CONCURRENTLY before deploying and
-- mark the migration applied (`prisma migrate resolve --applied`).

-- CreateIndex
CREATE INDEX "Account_userId_idx" ON "Account"("userId");

-- CreateIndex
CREATE INDEX "Comment_userId_createdAt_idx" ON "Comment"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Comment_parentCommentId_idx" ON "Comment"("parentCommentId");

-- CreateIndex
CREATE INDEX "CommentEditHistory_commentId_idx" ON "CommentEditHistory"("commentId");

-- CreateIndex
CREATE INDEX "CommentVote_commentId_idx" ON "CommentVote"("commentId");

-- CreateIndex
CREATE INDEX "CommunityInvite_communityId_inviteeId_status_idx" ON "CommunityInvite"("communityId", "inviteeId", "status");

-- CreateIndex
CREATE INDEX "CommunityInvite_inviteeId_idx" ON "CommunityInvite"("inviteeId");

-- CreateIndex
CREATE INDEX "CommunityMember_communityId_idx" ON "CommunityMember"("communityId");

-- CreateIndex
CREATE INDEX "CommunityModerator_communityId_idx" ON "CommunityModerator"("communityId");

-- CreateIndex
CREATE INDEX "Event_communityId_endTime_idx" ON "Event"("communityId", "endTime");

-- CreateIndex
CREATE INDEX "EventParticipant_userId_idx" ON "EventParticipant"("userId");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Notification_postId_idx" ON "Notification"("postId");

-- CreateIndex
CREATE INDEX "Notification_commentId_idx" ON "Notification"("commentId");

-- CreateIndex
CREATE INDEX "Notification_inviteId_idx" ON "Notification"("inviteId");

-- CreateIndex
CREATE INDEX "Post_visible_createdAt_id_idx" ON "Post"("createdAt" DESC, "id" DESC) WHERE (status = 'PUBLISHED' AND NOT "isDeleted");

-- CreateIndex
CREATE INDEX "Post_communityId_createdAt_id_idx" ON "Post"("communityId", "createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "Post_communityId_upvotes_id_idx" ON "Post"("communityId", "upvotes" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "Post_communityId_downvotes_id_idx" ON "Post"("communityId", "downvotes" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "Post_userId_createdAt_idx" ON "Post"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "PostEditHistory_postId_idx" ON "PostEditHistory"("postId");

-- CreateIndex
CREATE INDEX "PostVote_postId_idx" ON "PostVote"("postId");

-- CreateIndex
CREATE INDEX "SavedComment_commentId_idx" ON "SavedComment"("commentId");

-- CreateIndex
CREATE INDEX "SavedPost_postId_idx" ON "SavedPost"("postId");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "UserBlock_blockedId_idx" ON "UserBlock"("blockedId");
