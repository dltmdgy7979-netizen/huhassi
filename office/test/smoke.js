// 시험 — 가짜 Meta 를 세우고 오피스 서버를 실제로 띄워서 문·장부·줄을 확인한다.
// 실행: cd office && npm test   (돈이 나가지 않는다)
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");

const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fe0dc8b2c50000000049454e44ae426082", "hex");
const JPG = Buffer.from("ffd8ffe000104a46494600010100000100010000ffd9", "hex");
let metaCalls = 0;
let geminiCalls = 0;
let lastBody = null;
let lastGemini = null;
let modelsEmpty = false;
const fake = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    // 가짜 구글 나노바나나
    if (req.url.startsWith("/models/gemini-nano-banana-2.1:generateContent")) {
      geminiCalls++;
      lastGemini = { key: req.headers["x-goog-api-key"], body: JSON.parse(b) };
      const text = lastGemini.body.contents[0].parts.find((p) => p.text).text;
      if (text.includes("REFUSE-ME")) {
        res.end(JSON.stringify({ candidates: [{ finishReason: "IMAGE_SAFETY", content: { parts: [] } }] }));
        return;
      }
      res.end(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ inlineData: { mimeType: "image/jpeg", data: JPG.toString("base64") } }] } }] }));
      return;
    }
    if (req.url === "/models") {
      res.end(JSON.stringify({ data: modelsEmpty ? [] : [{ id: "muse-image-1.0" }] }));
      return;
    }
    metaCalls++;
    lastBody = JSON.parse(b);
    if (lastBody.input[0].content[0].text.includes("META-FAIL")) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: "Unsupported tool type: 'image_generation'" }));
      return;
    }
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
    GEMINI_BASE_URL: `http://127.0.0.1:${fake.address().port}`, GEMINI_API_KEY: "fake-gemini",
    OFFICE_PASSWORD: "correct horse battery", AGENT_API_SECRET: AGENT,
    DAILY_CAP_KRW: "210", COST_PER_IMAGE_KRW: "15", COST_PER_IMAGE_NANO_KRW: "60",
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
    // 새 기준 얼굴은 올릴 수 있지만, 있는 이름은 덮어쓰지 못한다
    const HB = { "x-agent-secret": AGENT };
    r = await fetch(`${BASE}/agent/refs?name=staff-test`, { method: "POST", headers: HB, body: PNG }); assert.equal(r.status, 201);
    r = await fetch(`${BASE}/agent/refs?name=secretary`, { method: "POST", headers: HB, body: PNG }); assert.equal(r.status, 409);
    r = await fetch(`${BASE}/agent/refs?name=Bad%20Name`, { method: "POST", headers: HB, body: PNG }); assert.equal(r.status, 400);
    r = await fetch(`${BASE}/agent/refs?name=staff-x`, { method: "POST", body: PNG }); assert.equal(r.status, 401);
    r = await fetch(`${BASE}/api/status`, { headers: H }); assert.equal(r.status, 401);
    r = await fetch(`${BASE}/agent/jobs`, { method: "POST", headers: H, body: JSON.stringify({ prompt, refs: ["nobody"] }) });
    assert.equal(r.status, 400);

    const waitJob = async (id, base, headers, want) => {
      let j;
      for (let i = 0; i < 60; i++) {
        j = (await (await fetch(`${BASE}${base}/jobs/${id}`, { headers })).json()).job;
        if (want.includes(j.status)) return j;
        await sleep(250);
      }
      return j;
    };
    const status = async () => (await (await fetch(`${BASE}/api/status`, { headers: { cookie } })).json()).budget;
    assert.equal((await status()).spentKrw, 15);

    // 6-1. 나노바나나: 비율·생각 최소·참고 얼굴이 실려 가고, JPEG 으로 돌아온다. 60원.
    r = await fetch(`${BASE}/agent/jobs`, { method: "POST", headers: H, body: JSON.stringify({ title: "인물", prompt, refs: ["secretary"], engine: "nano", aspect: "4:5" }) });
    assert.equal(r.status, 202);
    let nj = await waitJob((await r.json()).job.id, "/agent", H, ["candidate", "failed"]);
    assert.equal(nj.status, "candidate"); assert.equal(nj.usedEngine, "nano"); assert.equal(nj.aspect, "4:5");
    r = await fetch(`${BASE}${nj.imageUrl}`, { headers: H });
    assert.equal(r.headers.get("content-type"), "image/jpeg");
    assert.deepEqual(Buffer.from(await r.arrayBuffer()), JPG);
    assert.equal(lastGemini.key, "fake-gemini");
    const gc = lastGemini.body.generationConfig;
    assert.deepEqual(gc.responseModalities, ["IMAGE"]); assert.equal(gc.imageConfig.aspectRatio, "4:5");
    assert.equal(gc.thinkingConfig.thinkingLevel, "minimal");
    const gp = lastGemini.body.contents[0].parts;
    assert.equal(gp[0].inlineData.mimeType, "image/png"); assert.match(gp[1].text, /real photograph/);
    assert.equal((await status()).spentKrw, 75);
    assert.equal(metaCalls, 1);

    // 6-3. 안전 필터에 걸리면 다시 하지 않고 바로 멈춘다. 돈도 안 적는다.
    const before = geminiCalls;
    r = await fetch(`${BASE}/api/jobs`, { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({ prompt: prompt + " REFUSE-ME", engine: "nano" }) });
    nj = await waitJob((await r.json()).job.id, "/api", { cookie }, ["candidate", "failed"]);
    assert.equal(nj.status, "failed"); assert.match(nj.note, /안전 필터/);
    assert.equal(geminiCalls, before + 1);
    assert.equal((await status()).spentKrw, 75);

    // 6-2. 자동: 메타가 닫혀 있으면(모델 목록 빔) 기다리지 않고 나노바나나로.
    modelsEmpty = true;
    r = await fetch(`${BASE}/api/jobs`, { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({ prompt, engine: "auto", aspect: "16:9" }) });
    assert.equal(r.status, 202);
    nj = await waitJob((await r.json()).job.id, "/api", { cookie }, ["candidate", "failed"]);
    assert.equal(nj.status, "candidate"); assert.equal(nj.engine, "auto"); assert.equal(nj.usedEngine, "nano");
    assert.equal(metaCalls, 1);
    assert.equal((await status()).spentKrw, 135);
    modelsEmpty = false;

    // 6-2b. 자동: 메타 목록은 열려 있는데 실제로 거절하면, 기다리지 않고 바로 나노바나나로.
    r = await fetch(`${BASE}/api/jobs`, { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({ prompt: prompt + " META-FAIL", engine: "auto" }) });
    nj = await waitJob((await r.json()).job.id, "/api", { cookie }, ["candidate", "failed"]);
    assert.equal(nj.status, "candidate"); assert.equal(nj.usedEngine, "nano"); assert.equal(nj.attempts, 2);
    assert.equal(metaCalls, 2);
    assert.equal((await status()).spentKrw, 195);

    // 6-4. 이상한 값은 거절
    r = await fetch(`${BASE}/agent/jobs`, { method: "POST", headers: H, body: JSON.stringify({ prompt, engine: "dall-e" }) });
    assert.equal(r.status, 400);
    r = await fetch(`${BASE}/agent/jobs`, { method: "POST", headers: H, body: JSON.stringify({ prompt, aspect: "7:3" }) });
    assert.equal(r.status, 400);

    // 6-5. 장부: 상한 210원. 195원에서 나노바나나(60원)는 거절, 메타(15원)는 한 장 더 → 210원에서 막힘
    r = await fetch(`${BASE}/agent/jobs`, { method: "POST", headers: H, body: JSON.stringify({ prompt, engine: "nano" }) });
    assert.equal(r.status, 429);
    r = await fetch(`${BASE}/api/jobs`, { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({ prompt }) });
    assert.equal(r.status, 202);
    for (let i = 0; i < 40; i++) {
      if ((await status()).images === 5) break;
      await sleep(250);
    }
    const b = await status();
    assert.equal(b.spentKrw, 210); assert.equal(b.blocked, true); assert.deepEqual(b.byEngine, { meta: 2, nano: 3 });
    r = await fetch(`${BASE}/agent/jobs`, { method: "POST", headers: H, body: JSON.stringify({ prompt }) });
    assert.equal(r.status, 429);
    assert.equal(metaCalls, 3);

    // 7. 취소: 기다리는 자기 주문만 (상한에 닿아 주문이 안 들어가니 줄을 직접 확인)
    r = await fetch(`${BASE}/agent/jobs/${job.id}`, { method: "DELETE", headers: H });
    assert.equal(r.status, 409);

    // 8. 화면이 뜨는지
    r = await fetch(`${BASE}/`, { headers: { cookie } }); assert.equal(r.status, 200);
    r = await fetch(`${BASE}/assets/office.js`); assert.equal(r.status, 200);
    r = await fetch(`${BASE}/assets/..%2f..%2fserver.js`, { redirect: "manual" }); assert.equal(r.status, 404);

    // 9. 오피스 화면: 잠겨 있고, 로그인하면 열리고, 폴더 밖은 못 나감
    r = await fetch(`${BASE}/office/`, { redirect: "manual" }); assert.equal(r.status, 303);
    r = await fetch(`${BASE}/office/img/MAIN_BIG_3.webp`, { redirect: "manual" }); assert.equal(r.status, 303);
    r = await fetch(`${BASE}/office`, { headers: { cookie }, redirect: "manual" }); assert.equal(r.headers.get("location"), "/office/");
    r = await fetch(`${BASE}/office/`, { headers: { cookie } }); assert.equal(r.status, 200);
    assert.match(r.headers.get("content-type"), /text\/html/); assert.match(r.headers.get("content-security-policy"), /script-src 'self';/);
    r = await fetch(`${BASE}/office/floor.js`, { headers: { cookie } }); assert.equal(r.status, 200);
    r = await fetch(`${BASE}/office/one.js`, { headers: { cookie } }); assert.equal(r.status, 200);
    r = await fetch(`${BASE}/office/img/one/floor.webp`, { headers: { cookie } }); assert.equal(r.status, 200);
    r = await fetch(`${BASE}/office/lobby.html`, { headers: { cookie } }); assert.equal(r.status, 200);
    r = await fetch(`${BASE}/office/img/staff/E01-Sa.webp`, { headers: { cookie } }); assert.equal(r.status, 200);
    r = await fetch(`${BASE}/office/..%2f..%2fserver.js`, { headers: { cookie } }); assert.equal(r.status, 404);
    r = await fetch(`${BASE}/office/..%2findex.html`, { headers: { cookie } }); assert.equal(r.status, 404);

    console.log("\n시험 통과 ✓  (Meta 가짜 호출 %d번 · 나노바나나 가짜 호출 %d번)", metaCalls, geminiCalls);
  } finally {
    srv.kill();
    fake.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
