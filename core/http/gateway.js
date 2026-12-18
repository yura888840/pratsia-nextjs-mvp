import { gatewayConfig } from "./gateway-config.js";

export function gatewayClient(env = process.env) {
  const config = gatewayConfig(env);
  if (!config) return null;
  return {
    async post(endpoint, payload, signal) {
      const url = config.endpoints.get(endpoint);
      if (!url) throw new Error("Unknown gateway endpoint");
      const timeout = AbortSignal.timeout(20000);
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + config.token },
          body: JSON.stringify(payload),
          cache: "no-store",
          redirect: "error",
          signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        });
        if (response.status === 204 || response.status === 205) return { status: response.status };
        const body = response.ok ? await response.json() : await response.json().catch(() => undefined);
        return { status: response.status, body };
      } catch {
        return { status: timeout.aborted ? 504 : 502 };
      }
    },
  };
}
