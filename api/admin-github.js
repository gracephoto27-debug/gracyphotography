"use strict";

const crypto = require("node:crypto");

const OWNER = "gracephoto27-debug";
const REPO = "gracyphotography";
const BRANCH = "main";
const COOKIE_NAME = "grace_admin_session";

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

function validSession(req) {
  const secret = process.env.ADMIN_SESSION_SECRET || "";
  if (secret.length < 32) return false;
  const raw = parseCookies(req.headers.cookie)[COOKIE_NAME] || "";
  const parts = raw.split(".");
  if (parts.length !== 2) return false;
  const expected = crypto.createHmac("sha256", secret).update(parts[0]).digest("base64url");
  const left = Buffer.from(parts[1]);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return false;
  try {
    const session = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    return !!session && session.sub === process.env.ADMIN_USERNAME &&
      Number.isFinite(session.exp) && session.exp > Math.floor(Date.now() / 1000);
  } catch (_) {
    return false;
  }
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

function getPath(req) {
  const raw = Array.isArray(req.query.path) ? req.query.path[0] : req.query.path;
  const path = String(raw || "");
  if (!/^assets\/[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/.test(path) || path.includes("..")) return "";
  return path;
}

async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");

  if (!validSession(req)) return json(res, 401, { error: "Admin session expired. Sign in again." });

  const path = getPath(req);
  if (!path) return json(res, 400, { error: "Invalid asset path." });

  if (!["GET", "PUT", "DELETE"].includes(req.method)) {
    res.setHeader("Allow", "GET, PUT, DELETE");
    return json(res, 405, { error: "Method not allowed." });
  }
  if (req.method !== "GET" && !sameOrigin(req)) {
    return json(res, 403, { error: "Request origin is not allowed." });
  }

  const token = process.env.GITHUB_TOKEN || "";
  if (!token) return json(res, 503, { error: "GITHUB_TOKEN is missing from Vercel environment variables." });

  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const url = "https://api.github.com/repos/" + OWNER + "/" + REPO +
    "/contents/" + encodedPath + (req.method === "GET" ? "?ref=" + BRANCH : "");
  const headers = {
    "Authorization": "Bearer " + token,
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28"
  };
  const options = { method: req.method, headers };

  if (req.method === "PUT" || req.method === "DELETE") {
    const body = typeof req.body === "string" ? (() => {
      try { return JSON.parse(req.body); } catch (_) { return {}; }
    })() : (req.body || {});
    if (typeof body.message !== "string" || body.message.length > 160) {
      return json(res, 400, { error: "Invalid commit message." });
    }
    const payload = { message: body.message, branch: BRANCH };
    if (req.method === "PUT") {
      if (typeof body.content !== "string" || body.content.length > 4200000) {
        return json(res, 413, { error: "Optimized upload is too large. Keep image files under 3 MB." });
      }
      payload.content = body.content;
      if (body.sha) payload.sha = String(body.sha);
    } else {
      if (typeof body.sha !== "string" || !body.sha) return json(res, 400, { error: "Missing asset SHA." });
      payload.sha = body.sha;
    }
    options.headers = Object.assign({}, headers, { "Content-Type": "application/json" });
    options.body = JSON.stringify(payload);
  }

  try {
    const upstream = await fetch(url, options);
    const text = await upstream.text();
    res.statusCode = upstream.status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.end(text || "{}");
  } catch (_) {
    return json(res, 502, { error: "GitHub could not be reached. Try again." });
  }
}

module.exports = handler;
