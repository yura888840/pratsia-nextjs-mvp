import { translate } from "../../../common/i18n/index.js";
import { maxMessageLength } from "../../../common/assistant/contract.js";

// Stateless stub. The ID correlates messages within one open window only.
export async function POST(request) {
  const invalid = () => Response.json({ error: "invalid_request" }, { status: 400 });
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return Response.json({ error: "expected_json" }, { status: 415 });
  }
  const body = await request.json().catch(() => null);
  if (body?.action === "start") {
    return Response.json({ sessionId: crypto.randomUUID() });
  }
  if (
    body?.action !== "message" ||
    typeof body.sessionId !== "string" ||
    !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(body.sessionId) ||
    typeof body.message !== "string" ||
    !body.message.trim() ||
    body.message.length > maxMessageLength
  ) return invalid();

  return Response.json({ reply: translate("assistant.reply") });
}
