// 경리 — 하루 비용 상한 (기본 3,000원).
//
// ★ 그림을 Meta 에 보내기 '직전'에 canSpend() 로 묻는다. 넘으면 보내지 않는다.
//   주문 자체도 상한에 닿은 날에는 받지 않는다(서버.js).
// ★ 돈은 그림이 실제로 나왔을 때만 적는다. Meta 가 거절한 요청은 그림이
//   없으니 적지 않는다. 대신 '보낸 횟수'는 따로 센다 — 나중에 Meta 청구서와
//   맞춰 볼 때 쓴다.
// ★ 하루는 서울 시각 기준 0시에 바뀐다.

const { dailyCapKrw, costPerImageKrw, costPerImageNanoKrw, timeZone } = require("./config");

// 엔진별 한 장 값. 메타 15원, 나노바나나 60원 (config.js).
const COST = { meta: costPerImageKrw, nano: costPerImageNanoKrw };
const costOf = (engine) => COST[engine] || costPerImageKrw;
const store = require("./store");

function today() {
  // en-CA 형식이 YYYY-MM-DD 로 나온다.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function dayRow(ledger, day) {
  if (!ledger.days[day]) ledger.days[day] = { spentKrw: 0, images: 0, sends: 0 };
  const row = ledger.days[day];
  if (!row.byEngine) row.byEngine = {};
  return row;
}

function status() {
  const day = today();
  const row = store.readLedger().days[day] || { spentKrw: 0, images: 0, sends: 0 };
  return {
    day,
    spentKrw: row.spentKrw,
    capKrw: dailyCapKrw,
    leftKrw: Math.max(0, dailyCapKrw - row.spentKrw),
    images: row.images,
    sends: row.sends,
    costPerImageKrw,
    costPerImageNanoKrw,
    byEngine: row.byEngine || {},
    // 제일 싼 메타 한 장도 못 만들 때만 '막힘'. 나노바나나는 canSpend("nano") 로 따로 묻는다.
    blocked: row.spentKrw + costPerImageKrw > dailyCapKrw,
    nanoBlocked: row.spentKrw + costPerImageNanoKrw > dailyCapKrw,
  };
}

/** 이 엔진으로 한 장을 더 만들어도 상한 안인가? */
function canSpend(engine = "meta") {
  const s = status();
  return s.spentKrw + costOf(engine) <= s.capKrw;
}

function recordSend() {
  const l = store.readLedger();
  dayRow(l, today()).sends += 1;
  store.writeLedger(l);
}

function recordImage(engine = "meta") {
  const l = store.readLedger();
  const row = dayRow(l, today());
  row.spentKrw += costOf(engine);
  row.images += 1;
  row.byEngine[engine] = (row.byEngine[engine] || 0) + 1;
  store.writeLedger(l);
}

function history(days = 14) {
  const l = store.readLedger();
  return Object.entries(l.days)
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, days)
    .map(([day, row]) => ({ day, ...row }));
}

module.exports = { status, canSpend, recordSend, recordImage, history, today, costOf };
