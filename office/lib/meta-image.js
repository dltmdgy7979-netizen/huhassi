// 그림 만들기 — Meta Model API 한 곳. 다른 곳에서 api.meta.ai 를 부르지 않는다.
//
// ★ 요청 모양은 북사이트 src/lib/images/meta-image.ts (= 알짜밈에서 실제로
//   돌아가는 모양) 그대로다. 함부로 줄이거나 덧붙이지 말 것.
//   (1) 주소는 POST /v1/responses.  /v1/images/generations 는 404 가 난다.
//       이 404 를 "키 권한 문제"로 읽지 말 것 — 주소 문제다.
//   (2) tools 안의 enable_shell 은 반드시 true. 빠지면 400
//       "Unsupported tool type: 'image_generation'". 문서에 안 적혀 있다.
//   (3) 시간대에 따라 GET /v1/models 목록이 비면서 통째로 안 되는 때가 있다.
//       그때는 돈 쓰지 말고 줄에 세워 두고 나중에 다시 (queue.js).
//       ★ 닫힌 시간대에는 enable_shell: true 를 넣어도 400 "Unsupported tool type"
//       이 온다 (12-03 04:30 KST 확인). 그때 목록이 비어 있으면 (2)가 아니라 (3)이다.
//   막혔을 때 의심할 것은 (1)(2)(3) 이지, 키도 계정도 아니다.

// 시험(test/smoke.js)에서만 가짜 Meta 로 바꿀 수 있다. 실제 서버에서는 늘 api.meta.ai.
const BASE_URL =
  (process.env.NODE_ENV === "test" && process.env.META_BASE_URL) || "https://api.meta.ai/v1";
const IMAGE_MODEL = "muse-image-1.0";
const TIMEOUT_MS = 240_000;

function requestBody(prompt, refs = []) {
  const content = [{ type: "input_text", text: prompt }];
  for (const r of refs.slice(0, 10)) {
    // 형식을 실제와 맞춰야 한다. jpg 를 png 라고 적어 보내면 깨진 그림으로 읽힌다.
    content.push({
      type: "input_image",
      image_url: `data:${r.contentType};base64,${r.bytes.toString("base64")}`,
    });
  }
  return JSON.stringify({
    model: IMAGE_MODEL,
    input: [{ role: "user", type: "message", content }],
    max_output_tokens: 2048,
    store: true,
    stream: false,
    temperature: 0.6,
    top_p: 0.9,
    tools: [
      {
        type: "image_generation",
        output_format: "png",
        reasoning_strength: "high",
        enable_image_search: true,
        enable_web_search: true,
        enable_shell: true, // ★ 반드시 true. 위 (2).
      },
    ],
  });
}

const apiKey = () => (process.env.MODEL_API_KEY || "").trim();

// 최근 Meta 호출 기록 (서버 메모리, 최근 10건). 키는 적지 않는다.
// 대표님 화면과 클로드 '진행 보기'에서 그대로 보여 준다.
const recent = [];
function remember(method, path, status, body) {
  recent.unshift({ at: new Date().toISOString(), request: `${method} ${BASE_URL}${path}`, status, body: String(body || "").slice(0, 600) });
  recent.length = Math.min(recent.length, 10);
}

/** 한 번 보내서 PNG 한 장. 던지지 않고 이유를 돌려준다. 다시 하기는 줄(queue.js)이 맡는다. */
async function generateImagePng(prompt, refs = []) {
  const started = Date.now();
  const key = apiKey();
  if (!key) return { ok: false, reason: "서버에 MODEL_API_KEY 가 없어요.", durationMs: 0, sent: false };
  try {
    const res = await fetch(`${BASE_URL}/responses`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: requestBody(prompt, refs),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await res.text();
    remember("POST", "/responses", res.status, res.ok ? "(그림 받음, 본문 생략)" : text);
    if (!res.ok) {
      console.error("[meta-image] 거절", res.status, text.slice(0, 300));
      return { ok: false, reason: `Meta 가 거절했어요 (HTTP ${res.status}).`, durationMs: Date.now() - started, sent: true };
    }
    const parsed = JSON.parse(text);
    const item = (parsed.output || []).find((o) => o && o.type === "image_generation_call" && typeof o.result === "string");
    if (item) return { ok: true, png: Buffer.from(item.result, "base64"), durationMs: Date.now() - started, sent: true };
    console.error("[meta-image] 답에 그림이 없음", text.slice(0, 300));
    return { ok: false, reason: "답은 왔는데 그림이 없었어요.", durationMs: Date.now() - started, sent: true };
  } catch (error) {
    console.error("[meta-image] 호출 실패", error && error.name, error && error.message);
    remember("POST", "/responses", null, `${error && error.name}: ${error && error.message}`);
    const timeout = error && error.name === "TimeoutError";
    return {
      ok: false,
      reason: timeout ? "240초 안에 그림이 안 왔어요." : "Meta 에 닿지 못했어요.",
      durationMs: Date.now() - started,
      sent: true,
    };
  }
}

/** 지금 그림을 만들 수 있는 창인가? 물어보다 실패하면 '열림'으로 둔다. */
async function imageServiceOpen() {
  const key = apiKey();
  if (!key) return { open: false, note: "MODEL_API_KEY 없음" };
  try {
    const res = await fetch(`${BASE_URL}/models`, {
      headers: { authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(20_000),
    });
    const raw = await res.text();
    remember("GET", "/models", res.status, raw);
    if (!res.ok) return { open: true, note: `models HTTP ${res.status}` };
    const body = JSON.parse(raw);
    const list = Array.isArray(body.data) ? body.data : [];
    if (list.length === 0) return { open: false, note: "모델 목록이 비어 있음" };
    return list.some((m) => m && m.id === IMAGE_MODEL)
      ? { open: true, note: `모델 ${list.length}개` }
      : { open: false, note: `목록에 ${IMAGE_MODEL} 없음` };
  } catch (error) {
    remember("GET", "/models", null, `${error && error.name}: ${error && error.message}`);
    return { open: true, note: "목록을 못 물어봤음" };
  }
}

module.exports = { generateImagePng, imageServiceOpen, IMAGE_MODEL, hasKey: () => !!apiKey(), recentCalls: () => recent.slice() };
