"use strict";

const crypto = require("node:crypto");

const OWNER = "gracephoto27-debug";
const REPO = "gracyphotography";
const COOKIE_NAME = "grace_admin_session";
const SESSION_SECONDS = 8 * 60 * 60;

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function parseCookies(header) {
  const result = {};
  String(header || "").split(";").forEach((part) => {
    const index = part.indexOf("=");
    if (index < 0) return;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) result[key] = value;
  });
  return result;
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch (_) {
    return false;
  }
}

function safeEqualText(a, b) {
  const left = crypto.createHash("sha256").update(String(a)).digest();
  const right = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(left, right);
}

function passwordMatches(password, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = parts[1];
  const hashHex = parts[2];
  if (!/^[a-f0-9]{32,128}$/i.test(salt) || !/^[a-f0-9]{128}$/i.test(hashHex)) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = crypto.scryptSync(String(password), salt, expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

function sign(payload, secret) {
  return crypto.createHmac("sha256", secret).update(payload).digest("base64url");
}

function validSession(req) {
  const secret = process.env.ADMIN_SESSION_SECRET || "";
  if (secret.length < 32) return false;
  const raw = parseCookies(req.headers.cookie)[COOKIE_NAME] || "";
  const parts = raw.split(".");
  if (parts.length !== 2) return false;
  const expected = sign(parts[0], secret);
  if (!safeEqualText(parts[1], expected)) return false;
  try {
    const session = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    return !!session && session.sub === process.env.ADMIN_USERNAME &&
      Number.isFinite(session.exp) && session.exp > Math.floor(Date.now() / 1000);
  } catch (_) {
    return false;
  }
}

function setSessionCookie(res, value, maxAge) {
  res.setHeader("Set-Cookie",
    COOKIE_NAME + "=" + value +
    "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" + maxAge
  );
}

async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");

  if (req.method === "GET") {
    const authenticated = validSession(req);
    return json(res, 200, {
      authenticated: authenticated,
      user: authenticated ? process.env.ADMIN_USERNAME : null
    });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return json(res, 405, { error: "Method not allowed." });
  }
  if (!sameOrigin(req)) return json(res, 403, { error: "Request origin is not allowed." });

  const body = typeof req.body === "string" ? (() => {
    try { return JSON.parse(req.body); } catch (_) { return {}; }
  })() : (req.body || {});

  if (body.action === "logout") {
    setSessionCookie(res, "", 0);
    return json(res, 200, { success: true });
  }

  if (body.action !== "login") return json(res, 400, { error: "Unsupported action." });

  const configuredUser = process.env.ADMIN_USERNAME || "";
  const passwordHash = process.env.ADMIN_PASSWORD_HASH || "";
  const sessionSecret = process.env.ADMIN_SESSION_SECRET || "";
  const githubToken = process.env.GITHUB_TOKEN || "";

  if (!configuredUser || !passwordHash || sessionSecret.length < 32 || !githubToken) {
    return json(res, 503, {
      error: "Admin login is not configured yet. Add ADMIN_USERNAME, ADMIN_PASSWORD_HASH, ADMIN_SESSION_SECRET and GITHUB_TOKEN to Vercel."
    });
  }

  const username = String(body.username || "");
  const password = String(body.password || "");
  if (username.length > 100 || password.length > 256 ||
      !safeEqualText(username, configuredUser) || !passwordMatches(password, passwordHash)) {
    return json(res, 401, { error: "Incorrect username or password." });
  }

  try {
    const check = await fetch("https://api.github.com/repos/" + OWNER + "/" + REPO, {
      headers: {
        "Authorization": "Bearer " + githubToken,
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
      }
    });
    if (!check.ok) {
      return json(res, 503, { error: "The server-side GitHub token is invalid or cannot access this repository." });
    }
    const repository = await check.json();
    if (!repository.permissions || repository.permissions.push !== true) {
      return json(res, 503, { error: "The Vercel GitHub token needs Contents read/write access to this repository." });
    }

    const payload = Buffer.from(JSON.stringify({
      sub: configuredUser,
      exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS
    })).toString("base64url");
    const cookieValue = payload + "." + sign(payload, sessionSecret);
    setSessionCookie(res, cookieValue, SESSION_SECONDS);
    return json(res, 200, { success: true, user: configuredUser });
  } catch (_) {
    return json(res, 503, { error: "Could not verify the server-side GitHub connection. Try again." });
  }
}

module.exports = handler;
