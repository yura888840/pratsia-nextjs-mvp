import { gatewayConfig } from "./gateway-config.js";

// The operation is a logical name, never a URL supplied by the browser.
export function gatewayClient(env = process.env) {
  const config = gatewayConfig(env);
  if (!config) return null;
  return {
    async post(operation, payload, signal) {
      if (typeof operation !== "string" || !/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(operation))
        throw new Error("Invalid gateway operation");
      const timeout = AbortSignal.timeout(20000);
      try {
        const response = await fetch(new URL("/" + operation, config.origin), {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + config.token },
          body: JSON.stringify(payload),
          cache: "no-store",
          redirect: "error",
          signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        });
        if (!response.ok) {
          await response.body?.cancel();
          return { status: response.status };
        }
        return { status: 200, body: await response.json() };
      } catch {
        return { status: timeout.aborted ? 504 : 502 };
      }
    },
  };
}
