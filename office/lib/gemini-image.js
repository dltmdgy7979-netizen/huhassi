// 그림 만들기 (보조 엔진) — Google Gemini 이미지. Meta 가 닫힌 시간대에 대표님이 고르면 쓴다.
//
// ★ 키는 Railway 변수 GEMINI_API_KEY. 주소에 키를 붙이지 않고 x-goog-api-key 머리글로 보낸다
//   (주소는 로그에 남을 수 있어서).
// ★ 모델은 GEMINI_IMAGE_MODEL 로 바꿀 수 있다. 기본은 gemini-2.5-flash-image.
// ★ 가로 16:9 는 imageConfig.aspectRatio 로 정한다.
// ★ 그림은 candidates[0].content.parts[] 중 inlineData(base64) 에 들어 있다.
//   PNG 가 아닐 수도 있어서 받은 형식을 그대로 돌려준다.

const log = require("./call-log");

const BASE_URL =
  (process.env.NODE_ENV === "test" && process.env.GEMINI_BASE_URL) || "https://generativelanguage.googleapis.com/v1beta";
const TIMEOUT_MS = 240_000;
const model = () => (process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image").trim();
const apiKey = () => (process.env.GEMINI_API_KEY || "").trim();

function requestBody(prompt, refs, aspectRatio) {
  const parts = [{ text: prompt }];
  for (const r of refs.slice(0, 10)) {
    parts.push({ inline_data: { mime_type: r.contentType, data: r.bytes.toString("base64") } });
  }
  return JSON.stringify({
    contents: [{ role: "user", parts }],
    generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio } },
  });
}

async function generateImage(prompt, refs = [], { aspectRatio = "16:9" } = {}) {
  const started = Date.now();
  const key = apiKey();
  if (!key) return { ok: false, reason: "서버에 GEMINI_API_KEY 가 없어요.", durationMs: 0, sent: false };
  const path = `/models/${model()}:generateContent`;
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: { "x-goog-api-key": key, "content-type": "application/json" },
      body: requestBody(prompt, refs, aspectRatio),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await res.text();
    if (!res.ok) {
      log.remember(`POST ${BASE_URL}${path}`, res.status, text);
      console.error("[gemini-image] 거절", res.status, text.slice(0, 300));
      return { ok: false, reason: `Gemini 가 거절했어요 (HTTP ${res.status}).`, durationMs: Date.now() - started, sent: true };
    }
    const parsed = JSON.parse(text);
    const parts = (parsed.candidates && parsed.candidates[0] && parsed.candidates[0].content && parsed.candidates[0].content.parts) || [];
    const img = parts.map((p) => p.inlineData || p.inline_data).find((d) => d && d.data);
    if (img) {
      log.remember(`POST ${BASE_URL}${path}`, res.status, `(그림 받음 ${img.mimeType || img.mime_type}, 본문 생략)`);
      return { ok: true, png: Buffer.from(img.data, "base64"), mimeType: img.mimeType || img.mime_type || "image/png", durationMs: Date.now() - started, sent: true };
    }
    log.remember(`POST ${BASE_URL}${path}`, res.status, text.replace(/"data":\s*"[^"]{100,}"/g, '"data":"(생략)"'));
    console.error("[gemini-image] 답에 그림이 없음", text.slice(0, 300));
    return { ok: false, reason: "Gemini 답에 그림이 없었어요.", durationMs: Date.now() - started, sent: true };
  } catch (error) {
    log.remember(`POST ${BASE_URL}${path}`, null, `${error && error.name}: ${error && error.message}`);
    return { ok: false, reason: error && error.name === "TimeoutError" ? "240초 안에 그림이 안 왔어요." : "Gemini 에 닿지 못했어요.", durationMs: Date.now() - started, sent: true };
  }
}

module.exports = { generateImage, hasKey: () => !!apiKey(), model };
