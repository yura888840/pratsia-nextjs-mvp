import { gatewaySubject } from "../../core/http/gateway-subject.js";
import { gatewayClient, rateLimited } from "../../core/http/gateway.js";
import { jsonNoStore } from "../../core/http/json.js";

const limit = 64 * 1024;

export async function POST(request) {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
    return jsonNoStore({ error: "expected_json" }, 415);

  let payload;
  try {
    const reader = request.body?.getReader();
    if (!reader) return jsonNoStore({ error: "invalid_json" }, 400);
    const chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return jsonNoStore({ error: "body_too_large" }, 413);
      }
      chunks.push(value);
    }
    payload = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return jsonNoStore({ error: "invalid_json" }, 400);
  }

  let gateway;
  try {
    gateway = gatewayClient(process.env, gatewaySubject(request));
  } catch {
    return jsonNoStore({ error: "ai_not_configured" }, 503);
  }
  if (!gateway) return jsonNoStore({ error: "ai_not_configured" }, 503);
  const { status, body, retryAfter } = await gateway.post("AI_ENDPOINT", payload, request.signal);
  if (status === 429) return rateLimited(retryAfter);
  if (status === 204 || status === 205)
    return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  return jsonNoStore(body === undefined ? { error: "ai_unavailable" } : body, status);
}
