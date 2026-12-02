// 서버 저장소 — Railway 볼륨(/data) 위의 파일들.
//
//   jobs/<id>.json        그림 주문 한 건 (상태·횟수·오류·결과 파일 이름)
//   candidates/<id>.png|jpg  만들어진 그림 = '후보'. 메타는 PNG, 나노바나나는 JPEG. 저절로 어디에 붙지 않는다.
//   refs/<이름>.<png|jpg> 기준 얼굴 사진 (참고 그림)
//   ledger.json           날짜별 쓴 돈 (서울 기준 하루)
//
// ★ 그림과 사진은 저장소(git)에 넣지 않는다. 설계서 8번.
// ★ 파일은 '임시 파일에 쓰고 이름 바꾸기'로 저장한다. 쓰다가 서버가 꺼져도
//   반쯤 쓴 파일이 남지 않게.

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { dataDir } = require("./config");

const dirs = {
  jobs: path.join(dataDir, "jobs"),
  candidates: path.join(dataDir, "candidates"),
  refs: path.join(dataDir, "refs"),
};
for (const d of Object.values(dirs)) fs.mkdirSync(d, { recursive: true });

function writeAtomic(file, data) {
  const tmp = `${file}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

// ---------- 주문 ----------
const ID_RE = /^[a-z0-9-]{8,40}$/;
const jobs = new Map();

function loadJobs() {
  for (const name of fs.readdirSync(dirs.jobs)) {
    if (!name.endsWith(".json")) continue;
    const job = readJson(path.join(dirs.jobs, name), null);
    if (job && ID_RE.test(job.id)) jobs.set(job.id, job);
  }
}
loadJobs();

function saveJob(job) {
  job.updatedAt = new Date().toISOString();
  jobs.set(job.id, job);
  writeAtomic(path.join(dirs.jobs, `${job.id}.json`), JSON.stringify(job, null, 2));
  return job;
}

function newJobId() {
  // 시간순으로 정렬되게 앞에 시각을 붙인다.
  return `${Date.now().toString(36)}-${crypto.randomBytes(5).toString("hex")}`;
}

const getJob = (id) => (ID_RE.test(String(id)) ? jobs.get(id) || null : null);
const listJobs = () => [...jobs.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

// ---------- 후보 그림 ----------
function saveCandidate(id, bytes, mime) {
  // 받은 형식을 믿지 않고 실제 내용으로 확장자를 정한다.
  const type = sniffType(bytes) || mime || "image/png";
  const ext = type === "image/jpeg" ? "jpg" : "png";
  const file = path.join(dirs.candidates, `${id}.${ext}`);
  writeAtomic(file, bytes);
  return `${id}.${ext}`;
}
/** 후보 파일의 형식 (보낼 때 content-type) */
const candidateType = (file) => (String(file).endsWith(".jpg") ? "image/jpeg" : "image/png");
function candidatePath(job) {
  if (!job || !job.result) return null;
  const file = path.join(dirs.candidates, path.basename(job.result));
  return fs.existsSync(file) ? file : null;
}

// ---------- 기준 얼굴 ----------
const REF_NAME_RE = /^[a-z0-9_-]{1,40}$/;
const REF_TYPES = { "image/png": "png", "image/jpeg": "jpg" };

function sniffType(buf) {
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  return null;
}

function saveRef(name, bytes) {
  if (!REF_NAME_RE.test(name)) throw new Error("이름은 영문 소문자·숫자·-·_ 만 써 주세요 (예: secretary).");
  // 보낸 쪽이 적은 형식을 믿지 않고 실제 내용으로 판단한다. (meta-image.js 주석 참고)
  const type = sniffType(bytes);
  if (!type) throw new Error("PNG 나 JPG 사진만 받아요.");
  for (const ext of Object.values(REF_TYPES)) {
    const old = path.join(dirs.refs, `${name}.${ext}`);
    if (fs.existsSync(old)) fs.unlinkSync(old);
  }
  writeAtomic(path.join(dirs.refs, `${name}.${REF_TYPES[type]}`), bytes);
  return { name, contentType: type, bytes: bytes.length };
}

function listRefs() {
  return fs
    .readdirSync(dirs.refs)
    .filter((f) => /\.(png|jpg)$/.test(f))
    .map((f) => ({ name: f.replace(/\.(png|jpg)$/, ""), file: f, bytes: fs.statSync(path.join(dirs.refs, f)).size }));
}

/** 이름들로 참고 그림을 읽는다. 없는 이름이 있으면 그 이름을 알려 준다. */
function loadRefs(names) {
  const out = [];
  const missing = [];
  for (const name of names) {
    const ref = listRefs().find((r) => r.name === name);
    if (!ref) {
      missing.push(name);
      continue;
    }
    const bytes = fs.readFileSync(path.join(dirs.refs, ref.file));
    out.push({ name, bytes, contentType: sniffType(bytes) });
  }
  return { refs: out, missing };
}
function refPath(name) {
  const ref = REF_NAME_RE.test(name) && listRefs().find((r) => r.name === name);
  return ref ? path.join(dirs.refs, ref.file) : null;
}

// ---------- 장부 ----------
const ledgerFile = path.join(dataDir, "ledger.json");
const readLedger = () => readJson(ledgerFile, { days: {} });
const writeLedger = (l) => writeAtomic(ledgerFile, JSON.stringify(l, null, 2));

module.exports = {
  saveJob, getJob, listJobs, newJobId,
  saveCandidate, candidatePath, candidateType,
  saveRef, listRefs, loadRefs, refPath, REF_NAME_RE,
  readLedger, writeLedger,
};
