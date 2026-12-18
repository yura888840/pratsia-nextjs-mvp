import { isIP } from "node:net";
import { getSession } from "../auth/auth.js";
import { sessionCookieName } from "../auth/auth-cookies.js";

// Only trust X-Real-IP when the edge overwrites it and direct access to Next.js is blocked.
export function gatewaySubject(request, env = process.env) {
  const session = getSession(request.cookies?.get(sessionCookieName)?.value);
  if (session?.userId) return "user:" + session.userId;
  const ip = request.headers.get("x-real-ip");
  if (env.TRUST_PROXY_REAL_IP === "1" && ip && isIP(ip)) return "ip:" + ip;
  return "guest";
}
