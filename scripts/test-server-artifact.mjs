import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const root = mkdtempSync(join(tmpdir(), "pratsia-release-"));
const cwd = join(root, "app");
const origin = "http://127.0.0.1:3189";
const env = {
  ...process.env,
  HOSTNAME: "127.0.0.1",
  PORT: "3189",
  PRATSIA_ORIGIN: origin,
  PRATSIA_DATA_DIR: join(root, "data"),
  PRATSIA_MAIL_DISABLED: "1",
};
const npm = (...args) => execFileSync("npm", ["run", ...args], {cwd, env, stdio: "inherit"});
const auth = async (action) => {
  const res = await fetch(origin + "/api/auth", {
    method: "POST",
    headers: {origin, "content-type": "application/json"},
    body: JSON.stringify({
      action, email: "editor@example.invalid", password: "Disposable-test-2026",
      ...(action === "register" ? {name: "Release Editor", accountType: "candidate"} : {}),
    }),
  });
  assert.equal(res.status, 200);
  return res.headers.get("set-cookie").split(";")[0];
};

let server;
try {
  mkdirSync(cwd);
  execFileSync("sha256sum", ["-c", "pratsia.tar.gz.sha256"], {cwd: "dist"});
  execFileSync("tar", ["-xzf", "dist/pratsia.tar.gz", "-C", cwd]);
  server = spawn("npm", ["start"], {cwd, env, detached: true, stdio: "inherit"});
  for (let i = 0; i < 80; i++) {
    assert.equal(server.exitCode, null, "Server exited during startup");
    const res = await fetch(origin + "/api/jobs").catch(() => null);
    if (res?.ok) break;
    await sleep(250);
  }
  for (const path of ["/api/jobs", "/favicon.svg", "/articles"]) {
    assert.equal((await fetch(origin + path)).status, 200, path);
  }
  const html = await (await fetch(origin + "/")).text();
  const css = html.match(/href="(\/_next\/static\/[^"]+\.css[^"]*)"/);
  assert.ok(css, "Missing stylesheet");
  assert.ok((await fetch(origin + css[1])).ok);
  await auth("register");
  npm("moderator", "--", "grant", "editor@example.invalid", "--mailbox-verified-by-operator");
  const cookie = await auth("login");
  const admin = () => fetch(origin + "/admin/articles", {headers: {cookie}});
  assert.equal((await admin()).status, 200);
  npm("moderator", "--", "revoke", "editor@example.invalid");
  assert.equal((await admin()).status, 404);
  npm("db:backup");
  console.log("Server artifact verified");
} finally {
  if (server?.pid && server.exitCode === null) {
    process.kill(-server.pid, "SIGTERM");
    await new Promise(resolve => server.once("exit", resolve));
  }
  rmSync(root, {recursive: true, force: true});
}
