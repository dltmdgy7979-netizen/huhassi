// 그림 만들기 2 — 구글 나노바나나 2.1 (Gemini API) 한 곳.
// 다른 곳에서 generativelanguage.googleapis.com 을 부르지 않는다.
//
// ★ 키: GEMINI_API_KEY (AI 스튜디오 → 프로젝트 ai-image → 키 nanobanana). 선불 충전식이라
//   잔액이 0 이 되면 구글 쪽에서 저절로 멈춘다. 자동 충전은 꺼 둠 (12-03).
// ★ 모델 이름 gemini-nano-banana-2.1 — 12-03 이 키의 모델 목록에서 확인.
// ★ thinkingLevel "minimal" 을 넣는다. 안 넣으면 한 장에 '생각' 토큰이 1,100개쯤 더 붙어
//   장당 약 $0.042, 넣으면 약 $0.036 (12-03 실제 호출로 확인). 단순한 장면은 차이 없음.
// ★ 그림은 JPEG 으로 온다. PNG 라고 우기지 말고 받은 형식 그대로 저장한다 (store.js).
// ★ 안전 필터에 걸리면 그림 없이 finishReason 이 SAFETY·IMAGE_SAFETY 등으로 온다.
//   같은 글로 다시 보내도 또 걸리니 '다시 하기' 하지 말고 바로 멈춘다 (refused: true).
//   실존 유명인 얼굴은 거의 다 걸린다.

const BASE_URL =
  (process.env.NODE_ENV === "test" && process.env.GEMINI_BASE_URL) || "https://generativelanguage.googleapis.com/v1beta";
const IMAGE_MODEL = "gemini-nano-banana-2.1";
const TIMEOUT_MS = 180_000;
const ASPECTS = ["1:1", "16:9", "9:16", "4:5", "5:4", "3:4", "4:3", "3:2", "2:3", "21:9"];
const REFUSE_REASONS = new Set(["SAFETY", "IMAGE_SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION", "IMAGE_PROHIBITED_CONTENT", "IMAGE_RECITATION"]);

const apiKey = () => (process.env.GEMINI_API_KEY || "").trim();

function requestBody(prompt, refs = [], aspect) {
  const parts = [];
  for (const r of refs.slice(0, 10)) {
    parts.push({ inlineData: { mimeType: r.contentType, data: r.bytes.toString("base64") } });
  }
  parts.push({ text: prompt });
  const imageConfig = ASPECTS.includes(aspect) ? { aspectRatio: aspect } : undefined;
  return JSON.stringify({
    contents: [{ role: "user", parts }],
    generationConfig: {
      responseModalities: ["IMAGE"],
      ...(imageConfig ? { imageConfig } : {}),
      thinkingConfig: { thinkingLevel: "minimal" },
    },
  });
}

/** 한 번 보내서 그림 한 장. 던지지 않고 이유를 돌려준다. */
async function generateImage(prompt, refs = [], { aspect } = {}) {
  const started = Date.now();
  const key = apiKey();
  if (!key) return { ok: false, stop: true, reason: "서버에 GEMINI_API_KEY 가 없어요. Railway 에 키를 넣은 뒤 다시 주문해 주세요.", durationMs: 0, sent: false };
  try {
    const res = await fetch(`${BASE_URL}/models/${IMAGE_MODEL}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": key, "content-type": "application/json" },
      body: requestBody(prompt, refs, aspect),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await res.text();
    if (!res.ok) {
      console.error("[gemini-image] 거절", res.status, text.slice(0, 300));
      // 잔액 0·결제 문제는 402/403/429 로 온다. 다시 해도 소용없으니 사람에게 알린다.
      const money = res.status === 402 || /billing|prepay|credit|quota/i.test(text);
      return {
        ok: false,
        reason: money ? `구글 결제·잔액 문제 같아요 (HTTP ${res.status}). AI 스튜디오 → 결제에서 잔액을 확인해 주세요.` : `구글이 거절했어요 (HTTP ${res.status}).`,
        stop: money || res.status === 400,
        durationMs: Date.now() - started,
        sent: true,
      };
    }
    const parsed = JSON.parse(text);
    const cand = (parsed.candidates || [])[0] || {};
    const img = ((cand.content && cand.content.parts) || []).find((p) => p && p.inlineData && p.inlineData.data);
    if (img) {
      return { ok: true, bytes: Buffer.from(img.inlineData.data, "base64"), mime: img.inlineData.mimeType || "image/jpeg", durationMs: Date.now() - started, sent: true };
    }
    const why = cand.finishReason || (parsed.promptFeedback && parsed.promptFeedback.blockReason) || "알 수 없음";
    const refused = REFUSE_REASONS.has(why) || !!(parsed.promptFeedback && parsed.promptFeedback.blockReason);
    console.error("[gemini-image] 그림 없음", why);
    return {
      ok: false,
      refused,
      reason: refused ? `구글 안전 필터에 걸렸어요 (${why}). 장면 설명을 바꿔서 다시 주문해 주세요.` : `답은 왔는데 그림이 없었어요 (${why}).`,
      durationMs: Date.now() - started,
      sent: true,
    };
  } catch (error) {
    console.error("[gemini-image] 호출 실패", error && error.name, error && error.message);
    const timeout = error && error.name === "TimeoutError";
    return { ok: false, reason: timeout ? "180초 안에 그림이 안 왔어요." : "구글에 닿지 못했어요.", durationMs: Date.now() - started, sent: true };
  }
}

module.exports = { generateImage, IMAGE_MODEL, ASPECTS, hasKey: () => !!apiKey() };
