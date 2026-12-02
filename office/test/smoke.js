// 시험 — 가짜 Meta 를 세우고 오피스 서버를 실제로 띄워서 문·장부·줄을 확인한다.
// 실행: cd office && npm test   (돈이 나가지 않는다)
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");

const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fe0dc8b2c50000000049454e44ae426082", "hex");
let metaCalls = 0;
let lastBody = null;
let modelsEmpty = false;
let geminiCalls = 0;
let geminiKeyHeader = null;
let lastGemini = null;
const fake = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    if (req.url.includes(":generateContent")) {
      geminiCalls++;
      geminiKeyHeader = req.headers["x-goog-api-key"];
      lastGemini = JSON.parse(b);
      res.end(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: PNG.toString("base64") } }] } }] }));
      return;
    }
    if (req.url === "/models") {
      res.end(JSON.stringify({ data: modelsEmpty ? [] : [{ id: "muse-image-1.0" }] }));
      return;
    }
    metaCalls++;
    lastBody = JSON.parse(b);
    res.end(JSON.stringify({ output: [{ type: "image_generation_call", result: PNG.toString("base64") }] }));
  });
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 18000 + Math.floor(Math.random() * 1000);
const BASE = `http://127.0.0.1:${PORT}`;
const AGENT = "a".repeat(32);

async function main() {
  await new Promise((r) => fake.listen(0, r));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "office-"));
  const env = {
    ...process.env, NODE_ENV: "test", PORT: String(PORT), DATA_DIR: dataDir,
    META_BASE_URL: `http://127.0.0.1:${fake.address().port}`, MODEL_API_KEY: "fake",
    GEMINI_BASE_URL: `http://127.0.0.1:${fake.address().port}`, GEMINI_API_KEY: "gfake", COST_GEMINI_KRW: "10",
    OFFICE_PASSWORD: "correct horse battery", AGENT_API_SECRET: AGENT,
    DAILY_CAP_KRW: "40", COST_PER_IMAGE_KRW: "15",
  };
  const srv = spawn(process.execPath, [path.join(__dirname, "..", "server.js")], { env, stdio: ["ignore", "inherit", "inherit"] });
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(`${BASE}/healthz`); break; } catch { await sleep(100); } }
    const prompt = "Photorealistic interior photo of the reception area, wide 16:9.";

    // 1. 잠금
    let r = await fetch(`${BASE}/`, { redirect: "manual" });
    assert.equal(r.status, 303); assert.equal(r.headers.get("location"), "/login");
    r = await fetch(`${BASE}/api/status`); assert.equal(r.status, 401);
    r = await fetch(`${BASE}/agent/jobs`); assert.equal(r.status, 401);
    r = await fetch(`${BASE}/agent/jobs`, { headers: { "x-agent-secret": "wrong" } }); assert.equal(r.status, 401);

    // 2. 틀린 비밀번호 → 다시 로그인 쪽, 맞는 비밀번호 → 쿠키
    r = await fetch(`${BASE}/login`, { method: "POST", body: "password=nope", headers: { "content-type": "application/x-www-form-urlencoded" }, redirect: "manual" });
    assert.equal(r.headers.get("location"), "/login?e=wrong");
    r = await fetch(`${BASE}/login`, { method: "POST", body: "password=" + encodeURIComponent(env.OFFICE_PASSWORD), headers: { "content-type": "application/x-www-form-urlencoded" }, redirect: "manual" });
    const cookie = r.headers.get("set-cookie").split(";")[0];
    assert.match(cookie, /^office_session=v1\./);
    r = await fetch(`${BASE}/api/status`, { headers: { cookie } }); assert.equal(r.status, 200);
    r = await fetch(`${BASE}/api/status`, { headers: { cookie: cookie.slice(0, -2) + "xx" } }); assert.equal(r.status, 401);

    // 3. 기준 얼굴 올리기 (대표님만)
    r = await fetch(`${BASE}/api/refs?name=secretary`, { method: "POST", body: PNG, headers: { cookie, "content-type": "image/png" } });
    assert.equal(r.status, 201);
    r = await fetch(`${BASE}/api/refs?name=bad`, { method: "POST", body: Buffer.from("hello"), headers: { cookie } });
    assert.equal(r.status, 400);

    // 4. 클로드 문으로 주문 → 후보 → 그림 받기
    const H = { "x-agent-secret": AGENT, "content-type": "application/json" };
    r = await fetch(`${BASE}/agent/jobs`, { method: "POST", headers: H, body: JSON.stringify({ title: "프런트", prompt, refs: ["secretary"] }) });
    assert.equal(r.status, 202);
    const { job } = await r.json();
    let got;
    for (let i = 0; i < 40; i++) {
      got = (await (await fetch(`${BASE}/agent/jobs/${job.id}`, { headers: H })).json()).job;
      if (got.status === "candidate") break;
      await sleep(250);
    }
    assert.equal(got.status, "candidate");
    r = await fetch(`${BASE}${got.imageUrl}`, { headers: H });
    assert.equal(r.status, 200); assert.equal(r.headers.get("content-type"), "image/png");
    assert.deepEqual(Buffer.from(await r.arrayBuffer()), PNG);
    // 요청 모양: enable_shell true, 참고 그림은 실제 형식, 실사 기본 문구 붙음
    const tool = lastBody.tools[0];
    assert.equal(tool.enable_shell, true); assert.equal(lastBody.model, "muse-image-1.0");
    const parts = lastBody.input[0].content;
    assert.match(parts[0].text, /real photograph/); assert.match(parts[0].text, /No text/);
    assert.match(parts[1].image_url, /^data:image\/png;base64,/);

    // 5. 클로드 문으로는 다른 건 못 함
    r = await fetch(`${BASE}/agent/refs`, { headers: H }); assert.equal(r.status, 404);
    r = await fetch(`${BASE}/api/status`, { headers: H }); assert.equal(r.status, 401);
    r = await fetch(`${BASE}/agent/jobs`, { method: "POST", headers: H, body: JSON.stringify({ prompt, refs: ["nobody"] }) });
    assert.equal(r.status, 400);

    // 5-2. Gemini 엔진: 키는 머리글로, 16:9, 사람 없는 장면 문구
    r = await fetch(`${BASE}/agent/jobs`, { method: "POST", headers: H, body: JSON.stringify({ title: "풍경", prompt: prompt + " Empty office, no people.", engine: "gemini" }) });
    assert.equal(r.status, 202);
    const gid = (await r.json()).job.id;
    for (let i = 0; i < 40; i++) {
      got = (await (await fetch(`${BASE}/agent/jobs/${gid}`, { headers: H })).json()).job;
      if (got.status === "candidate") break;
      await sleep(250);
    }
    assert.equal(got.status, "candidate"); assert.equal(got.engine, "gemini");
    assert.equal(geminiKeyHeader, "gfake");
    assert.equal(lastGemini.generationConfig.imageConfig.aspectRatio, "16:9");
    assert.deepEqual(lastGemini.generationConfig.responseModalities, ["IMAGE"]);
    r = await fetch(`${BASE}/agent/jobs`, { method: "POST", headers: H, body: JSON.stringify({ prompt, engine: "dalle" }) });
    assert.equal(r.status, 400);

    // 6. 장부: 상한 40원, Meta 15 + Gemini 10 + Meta 15 = 40 → 상한
    r = await fetch(`${BASE}/api/jobs`, { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({ prompt }) });
    assert.equal(r.status, 202);
    for (let i = 0; i < 40; i++) {
      const s = await (await fetch(`${BASE}/api/status`, { headers: { cookie } })).json();
      if (s.budget.images === 3) break;
      await sleep(250);
    }
    const s = await (await fetch(`${BASE}/api/status`, { headers: { cookie } })).json();
    assert.equal(s.budget.spentKrw, 40); assert.equal(s.budget.blocked, true);
    r = await fetch(`${BASE}/agent/jobs`, { method: "POST", headers: H, body: JSON.stringify({ prompt }) });
    assert.equal(r.status, 429);
    assert.equal(metaCalls, 2);
    assert.ok(s.queue.metaCalls.some((c) => c.request.endsWith("/responses") && c.status === 200));

    // 7. 취소: 기다리는 자기 주문만 (상한에 닿아 주문이 안 들어가니 줄을 직접 확인)
    r = await fetch(`${BASE}/agent/jobs/${job.id}`, { method: "DELETE", headers: H });
    assert.equal(r.status, 409);

    // 8. 화면이 뜨는지
    r = await fetch(`${BASE}/`, { headers: { cookie } }); assert.equal(r.status, 200);
    r = await fetch(`${BASE}/assets/office.js`); assert.equal(r.status, 200);
    r = await fetch(`${BASE}/assets/..%2f..%2fserver.js`, { redirect: "manual" }); assert.equal(r.status, 404);

    console.log("\n시험 통과 ✓  (Meta 가짜 호출 %d번, Gemini %d번)", metaCalls, geminiCalls);
  } finally {
    srv.kill();
    fake.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
