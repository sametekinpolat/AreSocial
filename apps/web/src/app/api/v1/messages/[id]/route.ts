import { MessageParamsSchema } from "@aresocial/shared/validations/messages";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { deleteMessage } from "@/lib/services/messages";

/** `DELETE /api/v1/messages/{id}` (#59): deletes one of your own messages; both people see "Message deleted". */
export const DELETE = withApi(
  { auth: "required", params: MessageParamsSchema, okStatus: 204 },
  ({ viewerId, params }): Promise<ApiResult<undefined>> => deleteMessage(viewerId, params.id)
);
