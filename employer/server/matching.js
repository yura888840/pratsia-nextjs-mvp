import { canUseEmployerFeatures } from "../access.js";
import { jsonNoStore } from "../../core/http/json.js";

export async function matchCandidates(user, payload, db, env = process.env) {
  if (!canUseEmployerFeatures(user)) return jsonNoStore({ error: "forbidden" }, 403);
  const { jobId, top = 100 } = payload;
  if (typeof jobId !== "string" || !jobId || !Number.isInteger(top) || top < 1 || top > 1000)
    return jsonNoStore({ error: "invalid_request" }, 400);
  const owned = db.prepare("SELECT id FROM jobs WHERE id=? AND owner_id=?").get(jobId, user.userId);
  if (!owned) return jsonNoStore({ error: "job_not_found" }, 404);

  let endpoint, vacancyId;
  const token = env.API_GATEWAY_TOKEN?.trim();
  try {
    if (!token || token.length < 32) throw new Error();
    const gateway = new URL(env.API_GATEWAY_ORIGIN);
    if (!["http:", "https:"].includes(gateway.protocol) || gateway.username || gateway.password ||
        gateway.pathname !== "/" || gateway.search || gateway.hash) throw new Error();
    endpoint = new URL("/internal/matching/v1/matches", gateway);
    const mapping = JSON.parse(env.MATCHING_VACANCY_MAP || "{}");
    if (!mapping || typeof mapping !== "object" || Array.isArray(mapping)) throw new Error();
    vacancyId = Object.hasOwn(mapping, jobId) ? mapping[jobId] : undefined;
    if (!Number.isSafeInteger(vacancyId) || vacancyId < 1)
      return jsonNoStore({ error: "vacancy_not_synced" }, 409);
  } catch {
    return jsonNoStore({ error: "matching_not_configured" }, 503);
  }

  const signal = AbortSignal.timeout(17500);
  try {
    const response = await fetch(endpoint, {
      method: "POST", cache: "no-store", redirect: "error", signal,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ vacancy_id: vacancyId, top }),
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 404) return jsonNoStore({ error: "vacancy_not_synced" }, 409);
      const status = [503, 504].includes(response.status) ? response.status : 502;
      return jsonNoStore({ error: "matching_unavailable" }, status);
    }
    const { data } = await response.json();
    const matches = data.matches === null ? [] : data.matches;
    if (data.vacancy_id !== vacancyId || !Number.isSafeInteger(data.evaluated) || data.evaluated < 0 ||
        !Array.isArray(matches) || matches.length > top || !matches.every(m =>
          Number.isSafeInteger(m.CVID) && m.CVID > 0 && Number.isInteger(m.Score) && m.Score >= 0 && m.Score <= 100))
      throw new Error();
    return jsonNoStore({ jobId, evaluated: data.evaluated,
      matches: matches.map(({ CVID, Score }) => ({ cvId: CVID, score: Score })) });
  } catch {
    return jsonNoStore({ error: "matching_unavailable" }, signal.aborted ? 504 : 502);
  }
}
