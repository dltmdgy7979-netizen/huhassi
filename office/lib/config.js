// 오피스 서버 설정 — 전부 환경변수에서 읽는다. 비밀값은 코드에 절대 적지 않는다.
//
// 대표님이 Railway 에 넣는 값
//   OFFICE_PASSWORD   로그인 비밀번호 (없으면 아무도 못 들어온다)
//   MODEL_API_KEY     Meta 그림 키 (없으면 메타 주문이 돌지 않는다)
//   GEMINI_API_KEY    구글 나노바나나 키 (없으면 나노바나나 주문이 돌지 않는다)
// 클로드가 Railway 에 넣는 값
//   AGENT_API_SECRET  클로드 전용 좁은 문 (24자 미만이거나 없으면 문이 닫힌다)
//   SESSION_SECRET    로그인 쿠키 서명용 (없으면 비밀번호에서 만들어 쓴다)
// 기본값이 있는 값
//   DAILY_CAP_KRW=3000  COST_PER_IMAGE_KRW=15(메타)  COST_PER_IMAGE_NANO_KRW=60(나노바나나)
//   DATA_DIR=/data  PORT=8080

const path = require("node:path");
const fs = require("node:fs");

function num(name, fallback) {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

function dataDir() {
  if (process.env.DATA_DIR) return process.env.DATA_DIR;
  // Railway 에는 /data 에 볼륨이 붙어 있다. 내 컴퓨터에서는 office/data 를 쓴다.
  try {
    fs.accessSync("/data", fs.constants.W_OK);
    return "/data";
  } catch {
    return path.join(__dirname, "..", "data");
  }
}

module.exports = {
  port: num("PORT", 8080),
  dailyCapKrw: num("DAILY_CAP_KRW", 3000),
  costPerImageKrw: num("COST_PER_IMAGE_KRW", 15),
  // 나노바나나 2.1: 장당 약 $0.036 (생각 최소) ≈ 부가세 포함 55~60원. 넉넉히 60.
  costPerImageNanoKrw: num("COST_PER_IMAGE_NANO_KRW", 60),
  dataDir: dataDir(),
  timeZone: "Asia/Seoul",
  secret: (name) => (process.env[name] || "").trim(),
};
