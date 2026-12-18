// Next.js server configuration. Only these operations can leave the application.
export function gatewayEndpoint(operation, env = process.env) {
  const endpoints = {
    chat: env.API_GATEWAY_CHAT_URL,
    matchCandidates: env.API_GATEWAY_MATCHING_URL,
  };
  if (!Object.hasOwn(endpoints, operation)) throw new Error("Unknown gateway operation");
  const value = endpoints[operation]?.trim();
  if (!value) return null;
  const url = new URL(value);
  const token = env.API_GATEWAY_TOKEN?.trim();
  if (!token || token.length < 32 || !["http:", "https:"].includes(url.protocol) ||
      url.username || url.password || url.search || url.hash || url.pathname === "/" ||
      url.origin === env.PRATSIA_ORIGIN)
    throw new Error("Invalid gateway configuration");
  return { url, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token } };
}
