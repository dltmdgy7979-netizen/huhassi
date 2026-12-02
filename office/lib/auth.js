// 문지기 — 두 개의 문.
//
// 1) 대표님 문: 비밀번호(OFFICE_PASSWORD) → 서명된 쿠키. 30일 유지.
//    비밀번호를 바꾸면 기존 로그인은 전부 풀린다(서명 열쇠가 비밀번호에서 나오므로).
//    틀린 비밀번호는 한 곳(IP)에서 15분에 5번까지만 받는다.
// 2) 클로드 전용 좁은 문: 머리글 x-agent-secret = AGENT_API_SECRET.
//    이 문으로 할 수 있는 건 "그림 주문, 진행 상황 보기, 결과 그림 받기" 셋뿐.
//    값이 없거나 24자보다 짧으면 문이 아예 닫힌다.

const crypto = require("node:crypto");
const { secret } = require("./config");

const COOKIE = "office_session";
const SESSION_DAYS = 30;
const AGENT_MIN_LEN = 24;

function safeEqual(a, b) {
  // 길이가 달라도 시간이 새지 않게 해시로 맞춘 뒤 비교한다.
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function signingKey() {
  const s = secret("SESSION_SECRET");
  const pw = secret("OFFICE_PASSWORD");
  // 비밀번호를 섞어 둬서, 비밀번호를 바꾸면 예전 쿠키가 모두 무효가 된다.
  return crypto.createHash("sha256").update(`office-session|${s}|${pw}`).digest();
}

const sign = (payload) => crypto.createHmac("sha256", signingKey()).update(payload).digest("base64url");

function makeSessionCookie() {
  const exp = Date.now() + SESSION_DAYS * 86_400_000;
  const payload = `v1.${exp}`;
  const value = `${payload}.${sign(payload)}`;
  return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}`;
}
const clearSessionCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

function readCookie(req, name) {
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

function isOwner(req) {
  if (!secret("OFFICE_PASSWORD")) return false;
  const v = readCookie(req, COOKIE);
  if (!v) return false;
  const parts = v.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const payload = `${parts[0]}.${parts[1]}`;
  if (!safeEqual(parts[2], sign(payload))) return false;
  return Number(parts[1]) > Date.now();
}

// ---- 틀린 비밀번호 막기 ----
const fails = new Map(); // ip -> [시각...]
const WINDOW_MS = 15 * 60_000;
const MAX_FAILS = 5;

function clientIp(req) {
  // Railway 는 앞에 프록시가 있어서 진짜 주소가 x-forwarded-for 첫 칸에 온다.
  const xf = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return xf || req.socket.remoteAddress || "?";
}

function loginLocked(req) {
  const ip = clientIp(req);
  const recent = (fails.get(ip) || []).filter((t) => Date.now() - t < WINDOW_MS);
  fails.set(ip, recent);
  return recent.length >= MAX_FAILS;
}

function checkPassword(req, given) {
  const pw = secret("OFFICE_PASSWORD");
  const ok = !!pw && safeEqual(String(given || ""), pw);
  if (!ok) {
    const ip = clientIp(req);
    fails.set(ip, [...(fails.get(ip) || []), Date.now()]);
  }
  return ok;
}

function isAgent(req) {
  const s = secret("AGENT_API_SECRET");
  if (!s || s.length < AGENT_MIN_LEN) return false;
  const given = String(req.headers["x-agent-secret"] || "").trim();
  return given.length > 0 && safeEqual(given, s);
}

module.exports = { isOwner, isAgent, makeSessionCookie, clearSessionCookie, loginLocked, checkPassword };
