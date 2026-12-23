-- A deleted community's moderators are told, and global moderators can bring it back (#399).
ALTER TYPE "NotificationType" ADD VALUE 'COMMUNITY_DELETED';
ALTER TYPE "ModActionType" ADD VALUE 'RESTORE_COMMUNITY';
