// One server-only origin for every operation. Routing belongs to api-gateway.
export function gatewayConfig(env = process.env) {
  const value = env.API_GATEWAY_ORIGIN?.trim();
  if (!value) {
    // Don't silently replace an existing live integration with the demo on upgrade.
    if ([env.NESTJS_CHAT_URL, env.API_GATEWAY_CHAT_URL, env.API_GATEWAY_MATCHING_URL]
      .some(old => old?.trim())) throw new Error("Set API_GATEWAY_ORIGIN");
    return null;
  }
  const url = new URL(value);
  const token = env.API_GATEWAY_TOKEN?.trim();
  if (!token || token.length < 32 || !["http:", "https:"].includes(url.protocol) ||
      url.username || url.password || url.search || url.hash || url.pathname !== "/" ||
      (env.PRATSIA_ORIGIN && url.origin === new URL(env.PRATSIA_ORIGIN).origin))
    throw new Error("Invalid gateway configuration");
  return { origin: url.origin, token };
}
