// 그림 엔진(Meta·Gemini) 최근 호출 기록 — 서버 메모리, 최근 10건. 키는 절대 적지 않는다.
// 대표님 화면 맨 아래와 클로드 '진행 보기'에 그대로 보여 준다.
const recent = [];
function remember(request, status, body) {
  recent.unshift({ at: new Date().toISOString(), request, status, body: String(body || "").slice(0, 600) });
  recent.length = Math.min(recent.length, 10);
}
module.exports = { remember, recentCalls: () => recent.slice() };
