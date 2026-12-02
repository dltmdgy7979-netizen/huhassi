// 그림 공장 — 주문 줄과 일꾼.
//
// 주문은 줄(jobs/)에 서고, 일꾼이 20초마다 줄을 보고 한 건씩 만든다.
// 서버가 다시 떠도 주문은 파일에 있으니 잃어버리지 않는다.
//
// 상태:  waiting(기다림) → running(만드는 중) → candidate(후보 나옴)
//          ↘ canceled(취소)                  ↘ failed(포기)
// ★ 결과는 '후보'다. 어디에도 저절로 붙지 않는다. 고르는 건 대표님.
// ★ Meta 가 닫힌 시간대(모델 목록이 빔)에는 보내지 않고 10분 뒤 다시 본다.
//   다만 목록과 실제가 어긋날 때가 있어서(북사이트 image-queue.ts 주석)
//   한 시간에 한 번은 진짜로 한 장 보내 본다. 나오면 30분은 목록을 묻지 않는다.
// ★ 하루 상한에 닿으면 보내지 않는다. 다음 날 0시(서울)가 지나면 저절로 다시 간다.

const store = require("./store");
const budget = require("./budget");
const meta = require("./meta-image");
const gemini = require("./gemini-image");
const callLog = require("./call-log");
const { composePrompt } = require("./photo-prompt");

const TICK_MS = 20_000;
const MAX_ATTEMPTS = 20;
const CLOSED_WAIT_MIN = 10;
const SHORT_WAIT_MIN = 3;
const LONG_WAIT_MIN = 20;
const SHORT_WAIT_ATTEMPTS = 3;
const BUDGET_WAIT_MIN = 30;
const PROBE_EVERY_MIN = 60;
const PROBE_TRUST_MIN = 30;

let probedAt = 0;
let trustUntil = 0;
let working = false;
let lastTick = { at: null, note: "아직 안 돎" };

const later = (min) => new Date(Date.now() + min * 60_000).toISOString();

function createJob({ title, prompt, style, refs, by, engine }) {
  const job = {
    id: store.newJobId(),
    title: String(title || "").slice(0, 80) || "이름 없는 주문",
    prompt: String(prompt),
    style: style === "none" ? "none" : "photo",
    refs: Array.isArray(refs) ? refs.map(String).slice(0, 10) : [],
    by: by === "agent" ? "agent" : "owner",
    engine: engine === "gemini" ? "gemini" : "meta",
    aspectRatio: "16:9",
    status: "waiting",
    attempts: 0,
    lastError: null,
    note: "줄에 섰어요.",
    nextTryAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    startedAt: null,
    finishedAt: null,
    result: null,
    durationMs: null,
  };
  return store.saveJob(job);
}

/** 서버가 다시 떴을 때, 만들던 중에 멈춘 것을 줄로 돌려놓는다. */
function releaseStuck() {
  for (const job of store.listJobs()) {
    if (job.status === "running") {
      job.status = "waiting";
      job.startedAt = null;
      job.note = "서버가 다시 떠서 줄로 돌려놨어요.";
      store.saveJob(job);
    }
  }
}

function nextDue() {
  const now = new Date().toISOString();
  return store
    .listJobs()
    .filter((j) => j.status === "waiting" && j.nextTryAt <= now)
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))[0];
}

function pushBackAll(min, note, onlyEngine) {
  for (const j of store.listJobs()) {
    if (j.status === "waiting" && (!onlyEngine || (j.engine || "meta") === onlyEngine)) {
      j.nextTryAt = later(min);
      j.note = note;
      store.saveJob(j);
    }
  }
}

async function runOne() {
  const job = nextDue();
  if (!job) return { kind: "idle" };

  const engine = job.engine === "gemini" ? "gemini" : "meta";
  if (!budget.canSpend(engine)) {
    pushBackAll(BUDGET_WAIT_MIN, `오늘 상한(${budget.status().capKrw.toLocaleString()}원)에 닿아서 기다려요. 서울 0시가 지나면 다시 해요.`);
    return { kind: "budget" };
  }

  const { refs, missing } = store.loadRefs(job.refs);
  if (missing.length) {
    job.status = "failed";
    job.lastError = `기준 얼굴이 없어요: ${missing.join(", ")}`;
    job.note = job.lastError;
    job.finishedAt = new Date().toISOString();
    store.saveJob(job);
    return { kind: "failed", id: job.id };
  }

  let probing = false;
  // 닫힌 시간대 확인은 Meta 에만 해당한다.
  if (engine === "meta" && Date.now() >= trustUntil) {
    const open = await meta.imageServiceOpen();
    if (!open.open) {
      if (Date.now() - probedAt < PROBE_EVERY_MIN * 60_000) {
        pushBackAll(CLOSED_WAIT_MIN, `Meta 가 닫힌 시간대 같아요 (${open.note}). 10분 뒤 다시 볼게요.`, "meta");
        return { kind: "closed", note: open.note };
      }
      probedAt = Date.now();
      probing = true;
    }
  }

  job.status = "running";
  job.startedAt = new Date().toISOString();
  job.note = probing ? "닫힌 것 같지만 확인삼아 보내 보는 중이에요." : "만드는 중이에요 (보통 30초~2분).";
  job.finalPrompt = composePrompt(job.prompt, { style: job.style, refNames: refs.map((r) => r.name) });
  store.saveJob(job);

  const result =
    engine === "gemini"
      ? await gemini.generateImage(job.finalPrompt, refs, { aspectRatio: job.aspectRatio || "16:9" })
      : await meta.generateImagePng(job.finalPrompt, refs);
  if (result.sent) budget.recordSend();
  job.durationMs = result.durationMs;
  job.startedAt = null;

  if (result.ok) {
    budget.recordImage(engine);
    job.status = "candidate";
    job.attempts += 1;
    job.result = store.saveCandidate(job.id, result.png);
    job.lastError = null;
    job.note = "후보가 나왔어요.";
    job.finishedAt = new Date().toISOString();
    store.saveJob(job);
    if (probing) trustUntil = Date.now() + PROBE_TRUST_MIN * 60_000;
    return { kind: "done", id: job.id };
  }

  if (probing) {
    // 확인삼아 보낸 것은 횟수에 넣지 않는다.
    job.status = "waiting";
    job.lastError = result.reason;
    store.saveJob(job);
    pushBackAll(CLOSED_WAIT_MIN, `확인삼아 보냈지만 역시 안 됐어요 (${result.reason}). 10분 뒤 다시.`, "meta");
    return { kind: "closed", note: result.reason };
  }

  job.attempts += 1;
  job.lastError = result.reason;
  if (job.attempts >= MAX_ATTEMPTS) {
    job.status = "failed";
    job.note = `${MAX_ATTEMPTS}번 해 봤는데 안 돼서 멈췄어요.`;
    job.finishedAt = new Date().toISOString();
  } else {
    const wait = job.attempts <= SHORT_WAIT_ATTEMPTS ? SHORT_WAIT_MIN : LONG_WAIT_MIN;
    job.status = "waiting";
    job.nextTryAt = later(wait);
    job.note = `안 됐어요 (${result.reason}). ${wait}분 뒤 다시 해요.`;
  }
  store.saveJob(job);
  return { kind: "retry", id: job.id };
}

async function tick() {
  if (working) return;
  working = true;
  try {
    const out = await runOne();
    lastTick = { at: new Date().toISOString(), note: out.kind };
    if (out.kind !== "idle") console.log("[queue]", out.kind, out.id || out.note || "");
  } catch (error) {
    lastTick = { at: new Date().toISOString(), note: "오류" };
    console.error("[queue] 도는 중 오류", error);
  } finally {
    working = false;
  }
}

function start() {
  releaseStuck();
  if (process.env.QUEUE_WORKER === "0") {
    console.log("[queue] QUEUE_WORKER=0 이라 일꾼을 세우지 않음");
    return;
  }
  setTimeout(() => void tick(), 3_000).unref();
  setInterval(() => void tick(), TICK_MS).unref();
  console.log("[queue] 그림 일꾼 시작 (20초마다)");
}

/** 기다리는 주문 취소. 만드는 중이거나 끝난 것은 못 바꾼다. */
function cancelJob(job) {
  if (!job || job.status !== "waiting") return false;
  job.status = "canceled";
  job.note = "취소했어요.";
  job.finishedAt = new Date().toISOString();
  store.saveJob(job);
  return true;
}

function summary() {
  const all = store.listJobs();
  const count = (s) => all.filter((j) => j.status === s).length;
  return {
    waiting: count("waiting"),
    running: count("running"),
    candidate: count("candidate"),
    failed: count("failed"),
    working,
    lastTick,
    metaKey: meta.hasKey(),
    geminiKey: gemini.hasKey(),
    geminiModel: gemini.model(),
    metaCalls: callLog.recentCalls(),
  };
}

module.exports = { createJob, cancelJob, start, summary, tick };
