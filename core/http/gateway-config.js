import templates from "./proxy.json" with { type: "json" };

// Only trusted templates can choose a path. No URL from the request is resolved here.
export function gatewayConfig(env = process.env) {
  const value = (env.API_GATEWAY ?? env.API_GATEWAY_ORIGIN)?.trim();
  if (!value) {
    if ([env.NESTJS_CHAT_URL, env.API_GATEWAY_CHAT_URL, env.API_GATEWAY_MATCHING_URL]
      .some(old => old?.trim())) throw new Error("Set API_GATEWAY");
    return null;
  }
  const url = new URL(value);
  const token = env.API_GATEWAY_TOKEN?.trim();
  if (!token || token.length < 32 || !["http:", "https:"].includes(url.protocol) ||
      url.username || url.password || url.search || url.hash || url.pathname !== "/" ||
      (env.PRATSIA_ORIGIN && url.origin === new URL(env.PRATSIA_ORIGIN).origin))
    throw new Error("Invalid gateway configuration");

  const endpoints = new Map();
  for (const [name, template] of Object.entries(templates)) {
    if (!/^\{API_GATEWAY\}(\/[a-zA-Z0-9_-]+)+$/.test(template))
      throw new Error("Invalid gateway template: " + name);
    endpoints.set(name, new URL(template.replace("{API_GATEWAY}", url.origin)));
  }
  return { endpoints, token };
}
