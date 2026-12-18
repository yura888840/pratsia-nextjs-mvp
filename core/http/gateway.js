import { createHmac } from "node:crypto";
import { gatewayConfig } from "./gateway-config.js";

export function gatewayClient(env = process.env, subject = "guest") {
  const config = gatewayConfig(env);
  if (!config) return null;
  const identity = createHmac("sha256", config.token).update("rate-limit:" + subject).digest("hex");
  return {
    async post(endpoint, payload, signal) {
      const url = config.endpoints.get(endpoint);
      if (!url) throw new Error("Unknown gateway endpoint");
      const timeout = AbortSignal.timeout(20000);
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + config.token,
            "X-Rate-Limit-Subject": identity },
          body: JSON.stringify(payload),
          cache: "no-store",
          redirect: "error",
          signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        });
        if (response.status === 429) {
          const value = Number(response.headers.get("retry-after"));
          await response.body?.cancel();
          return { status: 429, retryAfter: Number.isSafeInteger(value) && value > 0 ? value : 1 };
        }
        if (response.status === 204 || response.status === 205) return { status: response.status };
        const body = response.ok ? await response.json() : await response.json().catch(() => undefined);
        return { status: response.status, body };
      } catch {
        return { status: timeout.aborted ? 504 : 502 };
      }
    },
  };
}

export function rateLimited(retryAfter) {
  return Response.json({ error: "rate_limit_exceeded", retryAfter }, {
    status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" },
  });
}
