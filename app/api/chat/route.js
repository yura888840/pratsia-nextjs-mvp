import { gatewayEndpoint } from "../../../core/http/gateway.js";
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

async function forwardChat(payload, signal) {
  const unavailable = () => Response.json({ error: "chat_unavailable" }, { status: 502 });
  const timeout = AbortSignal.timeout(14000);
  try {
    const { url, headers } = gatewayEndpoint("chat");
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([signal, timeout]),
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 504) return Response.json({ error: "chat_timeout" }, { status: 504 });
      return unavailable();
    }

    const data = await response.json();
    if (payload.action === "start") {
      if (!isSessionId(data?.sessionId)) return unavailable();
      return Response.json({ sessionId: data.sessionId });
    }
    if (typeof data?.reply !== "string" || !data.reply.trim()) return unavailable();
    return Response.json({ reply: data.reply });
  } catch {
    if (timeout.aborted) return Response.json({ error: "chat_timeout" }, { status: 504 });
    return unavailable();
  }
}

export async function POST(request) {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return Response.json({ error: "expected_json" }, { status: 415 });
  }
  const payload = parsePayload(await request.json().catch(() => null));
  if (!payload) return Response.json({ error: "invalid_request" }, { status: 400 });

  if (process.env.API_GATEWAY_CHAT_URL?.trim()) return forwardChat(payload, request.signal);
  // A stale deployment must not silently switch a live chat to the demo.
  if (process.env.NESTJS_CHAT_URL?.trim()) return Response.json({ error: "chat_config_migration_required" }, { status: 503 });

  return payload.action === "start"
    ? Response.json({ sessionId: crypto.randomUUID() })
    : Response.json({ reply: translate("assistant.reply") });
}
