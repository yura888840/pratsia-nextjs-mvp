import { getCurrentUser } from "../../../../core/auth/session.js";
import { workflowRole } from "../../../../core/auth/permissions.js";
import { getSqlite } from "../../../../core/db/connection.js";
import { isAllowedOrigin } from "../../../../core/http/origin.js";
import { jsonNoStore } from "../../../../core/http/json.js";
import { writeArticle } from "../../../../admin/server/articles.js";

export async function POST(request) {
  if (!isAllowedOrigin(request)) return jsonNoStore({}, 403);
  const user = await getCurrentUser();
  if (workflowRole(user) !== "admin") return jsonNoStore({}, 403);
  const body = await request.json().catch(() => null);
  return jsonNoStore({}, writeArticle(getSqlite(), user.userId, body));
}
