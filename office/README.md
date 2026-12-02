# AI 오피스 서버 (office/)

후하씨 안의 대표님 전용 AI 오피스. 쇼케이스(저장소 맨 위 `server.js`, `public/`)와 따로 돈다.
Railway 서비스 **huhassi-office** 가 이 폴더만 배포한다 (Root Directory `/office`, 볼륨 `/data`).

지금은 **1단계: 서버 뼈대 + 그림 공장**까지. 사무실 화면은 다음 단계.

## 그림 엔진 (12-03 나노바나나 붙임)

| `engine` | 무엇 | 한 장 | 특징 |
|---|---|---|---|
| `meta` (기본) | 메타 Muse Image | 약 15원 | 제일 쌈. 닫힌 시간대가 있음 (11-27~12-02 5일 반) |
| `nano` | 구글 나노바나나 2.1 | 약 60원 | 닫힌 시간대 없음. 실존 유명인 얼굴은 거의 거절 |
| `auto` | 메타가 열려 있으면 메타, 닫혀 있으면 바로 나노바나나 | 15~60원 | |

- `aspect`: `1:1` `16:9` `9:16` `4:5` `5:4` `3:4` `4:3` `3:2` `2:3` `21:9` 중 하나 (안 주면 설명대로). 나노바나나는 비율 칸으로, 메타는 글로 붙인다.
- 나노바나나가 안전 필터로 거절하거나 결제(잔액) 문제가 나면 **다시 하지 않고 바로 '멈춤'**. 돈도 안 적는다.
- 구글 쪽은 선불 충전식이라 잔액이 0 이 되면 저절로 멈춘다 (자동 충전 꺼 둠). 하루 상한(경리)도 그대로 지킨다.

## 환경변수 (Railway → huhassi-office → Variables)

| 이름 | 누가 넣나 | 없으면 |
|---|---|---|
| `OFFICE_PASSWORD` | 대표님 | 아무도 로그인 못 함 |
| `MODEL_API_KEY` | 대표님 (북사이트와 같은 키) | 메타 주문을 못 만듦 |
| `GEMINI_API_KEY` | 대표님 (AI 스튜디오 → 프로젝트 `ai-image` → 키 `nanobanana`) | 나노바나나 주문을 못 만듦 (화면에서 고를 수 없게 막힘) |
| `AGENT_API_SECRET` | 클로드 (24자 이상) | 클로드 문이 닫힘 |
| `SESSION_SECRET` | 클로드 | 비밀번호만으로 쿠키 서명 (동작은 함) |
| `DAILY_CAP_KRW` | 선택, 기본 3000 | |
| `COST_PER_IMAGE_KRW` | 선택, 기본 15 (메타 한 장) | |
| `COST_PER_IMAGE_NANO_KRW` | 선택, 기본 60 (나노바나나 한 장) | |

값은 대화창·코드·문서에 절대 적지 않는다.

## 클로드 전용 좁은 문

머리글 `x-agent-secret: <AGENT_API_SECRET>` 로 들어온다. 할 수 있는 건 셋뿐이다 (주문에는 기다리는 자기 주문 거두기가 포함).

| 하는 일 | 요청 |
|---|---|
| 그림 주문 | `POST /agent/jobs` `{"title": "...", "prompt": "장면 설명(영어)", "refs": ["secretary"], "style": "photo", "engine": "meta", "aspect": "16:9"}` |
| 진행 보기 | `GET /agent/jobs` (장부·줄 요약 포함), `GET /agent/jobs/<id>` |
| 주문 취소 | `DELETE /agent/jobs/<id>` — 클로드가 넣은 주문이 아직 기다리는 중일 때만 |
| 결과 받기 | `GET /agent/jobs/<id>/image` (메타는 PNG, 나노바나나는 JPEG) |
| 기준 얼굴 올리기 | `POST /agent/refs?name=staff-e01` (본문은 PNG/JPG 그대로) — 새 이름만. 있는 이름은 409, 목록·내려받기는 대표님만 |

- `refs` 는 대표님이 화면에서 올려 둔 기준 얼굴 이름. 클로드 문으로는 올릴 수 없다.
- `style` 기본 `photo` — 실사 기본 문구(`lib/photo-prompt.js`)를 앞뒤로 붙인다. `none` 이면 안 붙인다.
- 하루 상한에 닿은 날은 주문이 `429` 로 거절된다.

## 파일

```
server.js            길 나누기 (공개 / 대표님 / 클로드)
lib/config.js        환경변수
lib/auth.js          로그인 쿠키, 틀린 비밀번호 막기, 클로드 문
lib/budget.js        경리 — 하루 상한, 장부
lib/queue.js         그림 공장 — 주문 줄과 일꾼 (닫힌 시간대·다시 하기)
lib/meta-image.js    Meta 부르는 곳 한 군데 (/v1/responses, enable_shell true)
lib/gemini-image.js  구글 나노바나나 부르는 곳 한 군데 (gemini-nano-banana-2.1, 생각 최소)
lib/photo-prompt.js  실사 기본 문구
lib/store.js         /data 볼륨 위 파일 저장 (주문·후보 그림·기준 얼굴·장부)
public/              로그인 쪽, 그림 공장 화면
test/smoke.js        가짜 Meta·가짜 구글로 전체를 돌려 보는 시험 (`npm test`, 돈 안 나감)
```
