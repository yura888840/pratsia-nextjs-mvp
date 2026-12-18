import { gatewaySubject } from "../../../core/http/gateway-subject.js";
import { gatewayClient, rateLimited } from "../../../core/http/gateway.js";
import { translate } from "../../../common/i18n/index.js";
import { maxMessageLength } from "../../../common/assistant/contract.js";

const isSessionId = value => typeof value === "string" &&
  /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(value);

function parsePayload(body) {
  if (body?.action === "start") return { action: "start" };
  if (
    body?.action !== "message" ||
    !isSessionId(body.sessionId) ||
    typeof body.message !== "string" ||
    !body.message.trim() ||
    body.message.length > maxMessageLength
  ) return null;

  return { action: "message", sessionId: body.sessionId, message: body.message };
}

export async function POST(request) {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return Response.json({ error: "expected_json" }, { status: 415 });
  }
  const payload = parsePayload(await request.json().catch(() => null));
  if (!payload) return Response.json({ error: "invalid_request" }, { status: 400 });

  let gateway;
  try {
    gateway = gatewayClient(process.env, gatewaySubject(request));
  } catch {
    return Response.json({ error: "chat_not_configured" }, { status: 503 });
  }
  if (!gateway) {
    return payload.action === "start"
      ? Response.json({ sessionId: crypto.randomUUID() })
      : Response.json({ reply: translate("assistant.reply") });
  }

  const { status, body, retryAfter } = await gateway.post("CHAT_API_ENDPOINT", payload, request.signal);
  if (status === 429) return rateLimited(retryAfter);
  if (status === 504) return Response.json({ error: "chat_timeout" }, { status });
  if (status === 200) {
    if (payload.action === "start" && isSessionId(body?.sessionId))
      return Response.json({ sessionId: body.sessionId });
    if (payload.action === "message" && typeof body?.reply === "string" && body.reply.trim())
      return Response.json({ reply: body.reply });
  }
  return Response.json({ error: "chat_unavailable" }, { status: status === 503 ? 503 : 502 });
}
