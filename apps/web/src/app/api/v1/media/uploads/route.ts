import type { UploadStatus, UploadTicket } from "@aresocial/shared/api";
import { JsonObjectSchema, UploadStatusQuerySchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { createUpload, getUploadStatuses } from "@/lib/services/media";

/**
 * Starts a photo upload (#180), like the web composer. Body: `purpose`
 * ("POST_IMAGE"), and the file's `mimeType` and `size`. Answers
 * with where to `PUT` the bytes; then call `.../{id}/complete`. Same type,
 * size and rate limits as the web (`createUpload`).
 */
export const POST = withApi(
  { auth: "required", body: JsonObjectSchema, okStatus: 201 },
  async ({ viewerId, body }): Promise<ApiResult<UploadTicket>> => createUpload(viewerId, body)
);

/** Where your uploads are (#180): `?ids=a,b`, one check for every photo in the composer. */
export const GET = withApi(
  { auth: "required", query: UploadStatusQuerySchema },
  async ({ viewerId, query }): Promise<ApiResult<UploadStatus[]>> => getUploadStatuses(viewerId, query.ids)
);
