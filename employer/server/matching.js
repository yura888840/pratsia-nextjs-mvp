import { gatewayClient, rateLimited } from "../../core/http/gateway.js";
import { canUseEmployerFeatures } from "../access.js";
import { jsonNoStore } from "../../core/http/json.js";

export async function matchCandidates(user, payload, db, env = process.env) {
  if (!canUseEmployerFeatures(user)) return jsonNoStore({ error: "forbidden" }, 403);
  const { jobId, top = 100 } = payload;
  if (typeof jobId !== "string" || !jobId || !Number.isInteger(top) || top < 1 || top > 1000)
    return jsonNoStore({ error: "invalid_request" }, 400);
  const owned = db.prepare("SELECT id FROM jobs WHERE id=? AND owner_id=?").get(jobId, user.userId);
  if (!owned) return jsonNoStore({ error: "job_not_found" }, 404);

  let gateway, vacancyId;
  try {
    gateway = gatewayClient(env, "user:" + user.userId);
    if (!gateway) return jsonNoStore({ error: "matching_not_configured" }, 503);
    const mapping = JSON.parse(env.MATCHING_VACANCY_MAP || "{}");
    if (!mapping || typeof mapping !== "object" || Array.isArray(mapping)) throw new Error();
    vacancyId = Object.hasOwn(mapping, jobId) ? mapping[jobId] : undefined;
    if (!Number.isSafeInteger(vacancyId) || vacancyId < 1)
      return jsonNoStore({ error: "vacancy_not_synced" }, 409);
  } catch {
    return jsonNoStore({ error: "matching_not_configured" }, 503);
  }

  const { status, body, retryAfter } = await gateway.post("MATCHING_ENDPOINT", { vacancy_id: vacancyId, top });
  if (status === 429) return rateLimited(retryAfter);
  if (status === 404) return jsonNoStore({ error: "vacancy_not_synced" }, 409);
  if (status !== 200)
    return jsonNoStore({ error: "matching_unavailable" }, [503, 504].includes(status) ? status : 502);

  const data = body?.data;
  const matches = data?.matches === null ? [] : data?.matches;
  if (data?.vacancy_id !== vacancyId || !Number.isSafeInteger(data.evaluated) || data.evaluated < 0 ||
      !Array.isArray(matches) || matches.length > top || !matches.every(m =>
        Number.isSafeInteger(m?.CVID) && m.CVID > 0 && Number.isInteger(m.Score) && m.Score >= 0 && m.Score <= 100))
    return jsonNoStore({ error: "matching_unavailable" }, 502);
  return jsonNoStore({ jobId, evaluated: data.evaluated,
    matches: matches.map(({ CVID, Score }) => ({ cvId: CVID, score: Score })) });
}
