// 후하씨 AI 오피스 서버 (1단계: 뼈대 + 그림 공장)
//
// 쇼케이스(저장소 맨 위 server.js, public/)와는 완전히 따로 돈다.
// Railway 서비스 huhassi-office 가 이 office/ 폴더만 배포한다.
// node 기본 모듈만 쓴다. 빌드 과정 없음.
//
// 문 세 개
//   공개        GET /healthz, /login, /robots.txt, /assets/*
//   대표님      로그인 쿠키 → 화면(/) 과 /api/*
//   클로드      x-agent-secret → /agent/* (주문(+기다리는 자기 주문 취소)·진행 보기·결과 받기·새 기준 얼굴 올리기만)

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const config = require("./lib/config");
const store = require("./lib/store");
const budget = require("./lib/budget");
const queue = require("./lib/queue");
const auth = require("./lib/auth");
const gemini = require("./lib/gemini-image");

const PUBLIC_DIR = path.join(__dirname, "public");
const MAX_JSON = 64 * 1024;
const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_WAITING = 30;

// ---------- 작은 도우미 ----------
const SEC_HEADERS = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "x-robots-tag": "noindex, nofollow",
  "content-security-policy":
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { ...SEC_HEADERS, "cache-control": "no-store", ...headers });
  res.end(body);
}
const json = (res, status, obj) => send(res, status, JSON.stringify(obj, null, 2), { "content-type": "application/json; charset=utf-8" });
const redirect = (res, to, headers = {}) => send(res, 303, "", { location: to, ...headers });

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) {
        reject(Object.assign(new Error("too large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readJson(req) {
  const buf = await readBody(req, MAX_JSON);
  try {
    return JSON.parse(buf.toString("utf8") || "{}");
  } catch {
    throw Object.assign(new Error("JSON 이 아니에요."), { status: 400 });
  }
}

function sendFile(res, file, type, extra = {}) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, "없어요");
    res.writeHead(200, { ...SEC_HEADERS, "content-type": type, "content-length": st.size, "cache-control": "private, max-age=300", ...extra });
    fs.createReadStream(file).pipe(res);
  });
}

// 오피스 화면 파일. 화면이 그림 자리·자리 표시를 style="" 로 그려서 이 길에만 인라인 스타일을 연다.
// 글꼴은 구글 글꼴. 스크립트는 여전히 우리 파일만.
const FLOOR_DIR = path.join(PUBLIC_DIR, "floor");
const FLOOR_TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml",
};
const FLOOR_CSP = {
  "content-security-policy":
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src https://fonts.gstatic.com; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};
function sendFloor(res, rel) {
  let name;
  try { name = decodeURIComponent(rel || "index.html"); } catch { return send(res, 404, "없어요"); }
  if (name.endsWith("/") || name === "") name += "index.html";
  const file = path.resolve(FLOOR_DIR, name);
  if (!file.startsWith(FLOOR_DIR + path.sep)) return send(res, 404, "없어요");
  const type = FLOOR_TYPES[path.extname(file).toLowerCase()];
  if (!type) return send(res, 404, "없어요");
  return sendFile(res, file, type, FLOOR_CSP);
}

// 바깥에 보여 줄 주문 모양 (파일 경로 같은 속 내용은 빼고)
function publicJob(job, base) {
  return {
    id: job.id,
    title: job.title,
    status: job.status,
    note: job.note,
    attempts: job.attempts,
    lastError: job.lastError,
    refs: job.refs,
    style: job.style,
    engine: job.engine || "meta",
    aspect: job.aspect || null,
    usedEngine: job.usedEngine || (job.status === "candidate" ? "meta" : null),
    by: job.by,
    createdAt: job.createdAt,
    nextTryAt: job.status === "waiting" ? job.nextTryAt : null,
    finishedAt: job.finishedAt,
    durationMs: job.durationMs,
    imageUrl: job.status === "candidate" ? `${base}/jobs/${job.id}/image` : null,
  };
}

// 주문 받기 — 대표님 문과 클로드 문이 같이 쓴다.
function validateOrder(body) {
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (prompt.length < 20) return "그림 설명(prompt)을 20자 이상 적어 주세요.";
  if (prompt.length > 8000) return "그림 설명이 너무 길어요 (8,000자까지).";
  if (body.refs !== undefined && !Array.isArray(body.refs)) return "refs 는 이름 목록이어야 해요.";
  const refs = (body.refs || []).map(String);
  if (refs.length > 10) return "기준 얼굴은 10장까지예요.";
  const known = new Set(store.listRefs().map((r) => r.name));
  const missing = refs.filter((r) => !known.has(r));
  if (missing.length) return `없는 기준 얼굴이에요: ${missing.join(", ")}`;
  if (body.engine !== undefined && !queue.ENGINES.includes(body.engine)) return "engine 은 meta · nano · auto 중 하나예요.";
  if (body.aspect !== undefined && body.aspect !== null && !gemini.ASPECTS.includes(body.aspect)) return `aspect 는 ${gemini.ASPECTS.join(" · ")} 중 하나예요.`;
  if (body.engine === "nano" && !gemini.hasKey()) return "서버에 나노바나나 키(GEMINI_API_KEY)가 아직 없어요.";
  const engineForCost = body.engine === "nano" ? "nano" : "meta";
  if (!budget.canSpend(engineForCost)) return `오늘 상한(${config.dailyCapKrw.toLocaleString()}원)에 닿았어요. 내일 다시 주문해 주세요.`;
  const waiting = store.listJobs().filter((j) => j.status === "waiting" || j.status === "running").length;
  if (waiting >= MAX_WAITING) return `줄이 가득 찼어요 (${MAX_WAITING}건). 먼저 것이 끝나면 주문해 주세요.`;
  return null;
}

function order(res, body, by, base) {
  const problem = validateOrder(body);
  if (problem) return json(res, problem.includes("상한") ? 429 : 400, { error: problem });
  const job = queue.createJob({ title: body.title, prompt: body.prompt.trim(), style: body.style, refs: body.refs, by, engine: body.engine, aspect: body.aspect });
  setImmediate(() => void queue.tick());
  return json(res, 202, { job: publicJob(job, base), budget: budget.status() });
}

// ---------- 길 나누기 ----------
async function handle(req, res) {
  const url = new URL(req.url, "http://x");
  const p = url.pathname;
  const m = req.method;

  // --- 공개 ---
  if (p === "/healthz") return json(res, 200, { ok: true });
  if (p === "/robots.txt") return send(res, 200, "User-agent: *\nDisallow: /\n", { "content-type": "text/plain" });
  if (p.startsWith("/assets/") && m === "GET") {
    const name = path.basename(p);
    const type = { ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml" }[path.extname(name)];
    if (!type) return send(res, 404, "없어요");
    return sendFile(res, path.join(PUBLIC_DIR, "assets", name), type);
  }
  if (p === "/login" && m === "GET") {
    if (auth.isOwner(req)) return redirect(res, "/");
    return sendFile(res, path.join(PUBLIC_DIR, "login.html"), "text/html; charset=utf-8");
  }
  if (p === "/login" && m === "POST") {
    if (auth.loginLocked(req)) return redirect(res, "/login?e=locked");
    const form = new URLSearchParams((await readBody(req, 4096)).toString("utf8"));
    if (!auth.checkPassword(req, form.get("password"))) return redirect(res, "/login?e=wrong");
    return redirect(res, "/", { "set-cookie": auth.makeSessionCookie() });
  }
  if (p === "/logout") return redirect(res, "/login", { "set-cookie": auth.clearSessionCookie() });

  // --- 클로드 전용 좁은 문: 주문 / 진행 보기 / 결과 받기 / 새 기준 얼굴 올리기 ---
  if (p.startsWith("/agent/")) {
    if (!auth.isAgent(req)) return json(res, 401, { error: "문이 닫혀 있어요." });
    const base = "/agent";
    if (p === "/agent/jobs" && m === "POST") return order(res, await readJson(req), "agent", base);
    if (p === "/agent/jobs" && m === "GET") {
      return json(res, 200, { budget: budget.status(), queue: queue.summary(), jobs: store.listJobs().slice(0, 50).map((j) => publicJob(j, base)) });
    }
    let mm = p.match(/^\/agent\/jobs\/([a-z0-9-]+)$/);
    if (mm && m === "GET") {
      const job = store.getJob(mm[1]);
      return job ? json(res, 200, { job: publicJob(job, base), budget: budget.status() }) : json(res, 404, { error: "그런 주문이 없어요." });
    }
    // 주문의 일부: 클로드가 넣은 주문을, 아직 기다리는 동안에만 거둘 수 있다.
    if (mm && m === "DELETE") {
      const job = store.getJob(mm[1]);
      if (!job || job.by !== "agent") return json(res, 404, { error: "그런 주문이 없어요." });
      return queue.cancelJob(job) ? json(res, 200, { job: publicJob(job, base) }) : json(res, 409, { error: "기다리는 주문만 취소할 수 있어요." });
    }
    // 기준 얼굴 올리기: 대표님이 준 사진을 클로드가 대신 올린다. 새 이름만 받고,
    // 이미 있는 기준 얼굴은 덮어쓰지 못한다. 목록 보기·내려받기는 여전히 대표님만.
    if (p === "/agent/refs" && m === "POST") {
      const name = String(url.searchParams.get("name") || "").trim();
      if (store.listRefs().some((r) => r.name === name)) return json(res, 409, { error: "그 이름은 벌써 있어요. 다른 이름을 써 주세요." });
      try {
        return json(res, 201, { ref: store.saveRef(name, await readBody(req, MAX_IMAGE)) });
      } catch (e) {
        return json(res, e.status || 400, { error: e.status === 413 ? "사진이 너무 커요 (10MB까지)." : e.message });
      }
    }
    mm = p.match(/^\/agent\/jobs\/([a-z0-9-]+)\/image$/);
    if (mm && m === "GET") {
      const file = store.candidatePath(store.getJob(mm[1]));
      return file ? sendFile(res, file, store.candidateType(file)) : json(res, 404, { error: "아직 그림이 없어요." });
    }
    return json(res, 404, { error: "이 문으로는 그건 못 해요." });
  }

  // --- 여기부터 대표님만 ---
  if (!auth.isOwner(req)) {
    if (p.startsWith("/api/")) return json(res, 401, { error: "로그인이 필요해요." });
    return redirect(res, "/login");
  }

  if (p === "/" && m === "GET") return sendFile(res, path.join(PUBLIC_DIR, "index.html"), "text/html; charset=utf-8");

  // 오피스 화면 (한 층 오피스·대표실·회의실). 파일은 public/floor/ 에 있다.
  if (p === "/office" && m === "GET") return redirect(res, "/office/");
  if (p.startsWith("/office/") && m === "GET") return sendFloor(res, p.slice("/office/".length));

  const base = "/api";
  if (p === "/api/status" && m === "GET") {
    return json(res, 200, { budget: budget.status(), history: budget.history(), queue: queue.summary() });
  }
  if (p === "/api/jobs" && m === "GET") return json(res, 200, { jobs: store.listJobs().slice(0, 100).map((j) => publicJob(j, base)) });
  if (p === "/api/jobs" && m === "POST") return order(res, await readJson(req), "owner", base);
  let mm = p.match(/^\/api\/jobs\/([a-z0-9-]+)\/image$/);
  if (mm && m === "GET") {
    const file = store.candidatePath(store.getJob(mm[1]));
    return file ? sendFile(res, file, store.candidateType(file)) : send(res, 404, "없어요");
  }
  mm = p.match(/^\/api\/jobs\/([a-z0-9-]+)$/);
  if (mm && m === "DELETE") {
    const job = store.getJob(mm[1]);
    if (!job) return json(res, 404, { error: "없어요" });
    return queue.cancelJob(job) ? json(res, 200, { ok: true }) : json(res, 409, { error: "기다리는 주문만 취소할 수 있어요." });
  }
  if (mm && m === "GET") {
    const job = store.getJob(mm[1]);
    return job ? json(res, 200, { job: { ...publicJob(job, base), prompt: job.prompt, finalPrompt: job.finalPrompt || null } }) : json(res, 404, { error: "없어요" });
  }
  if (p === "/api/refs" && m === "GET") return json(res, 200, { refs: store.listRefs().map((r) => ({ name: r.name, bytes: r.bytes })) });
  if (p === "/api/refs" && m === "POST") {
    const name = String(url.searchParams.get("name") || "").trim();
    try {
      const saved = store.saveRef(name, await readBody(req, MAX_IMAGE));
      return json(res, 201, { ref: saved });
    } catch (e) {
      return json(res, e.status || 400, { error: e.status === 413 ? "사진이 너무 커요 (10MB까지)." : e.message });
    }
  }
  mm = p.match(/^\/api\/refs\/([a-z0-9_-]+)\/image$/);
  if (mm && m === "GET") {
    const file = store.refPath(mm[1]);
    return file ? sendFile(res, file, file.endsWith(".png") ? "image/png" : "image/jpeg") : send(res, 404, "없어요");
  }

  return send(res, 404, "없어요");
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((err) => {
    console.error("[server]", err && err.message);
    if (!res.headersSent) json(res, err.status || 500, { error: err.status === 413 ? "너무 커요." : "서버에서 문제가 났어요." });
  });
});

server.requestTimeout = 120_000;
server.listen(config.port, () => {
  console.log(`[office] ${config.port} 에서 열림 · 저장 위치 ${config.dataDir}`);
  console.log(`[office] 로그인 ${process.env.OFFICE_PASSWORD ? "켜짐" : "비밀번호 없음 — 아무도 못 들어옴"} · 클로드 문 ${(process.env.AGENT_API_SECRET || "").trim().length >= 24 ? "열림" : "닫힘"} · 나노바나나 키 ${gemini.hasKey() ? "있음" : "없음"}`);
  queue.start();
});

for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => server.close(() => process.exit(0)));
