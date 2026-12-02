# AI 오피스 서버 (office/)

후하씨 안의 대표님 전용 AI 오피스. 쇼케이스(저장소 맨 위 `server.js`, `public/`)와 따로 돈다.
Railway 서비스 **huhassi-office** 가 이 폴더만 배포한다 (Root Directory `/office`, 볼륨 `/data`).

지금은 **1단계: 서버 뼈대 + 그림 공장**까지. 사무실 화면은 다음 단계.

## 환경변수 (Railway → huhassi-office → Variables)

| 이름 | 누가 넣나 | 없으면 |
|---|---|---|
| `OFFICE_PASSWORD` | 대표님 | 아무도 로그인 못 함 |
| `MODEL_API_KEY` | 대표님 (북사이트와 같은 키) | 일꾼이 그림을 못 만듦 |
| `AGENT_API_SECRET` | 클로드 (24자 이상) | 클로드 문이 닫힘 |
| `SESSION_SECRET` | 클로드 | 비밀번호만으로 쿠키 서명 (동작은 함) |
| `GEMINI_API_KEY` | 대표님 | Gemini 주문을 안 받음 |
| `GEMINI_IMAGE_MODEL` | 선택, 기본 `gemini-2.5-flash-image` | |
| `COST_GEMINI_KRW` | 선택, 기본 60 (pro 모델이면 200) | |
| `DAILY_CAP_KRW` | 선택, 기본 3000 | |
| `COST_PER_IMAGE_KRW` | 선택, 기본 15 | |

값은 대화창·코드·문서에 절대 적지 않는다.

## 클로드 전용 좁은 문

머리글 `x-agent-secret: <AGENT_API_SECRET>` 로 들어온다. 할 수 있는 건 셋뿐이다 (주문에는 기다리는 자기 주문 거두기가 포함).

| 하는 일 | 요청 |
|---|---|
| 그림 주문 | `POST /agent/jobs` `{"title": "...", "prompt": "장면 설명(영어)", "refs": ["secretary"], "style": "photo", "engine": "meta"}` — `engine` 은 `meta`(기본) 또는 `gemini` |
| 진행 보기 | `GET /agent/jobs` (장부·줄 요약 포함), `GET /agent/jobs/<id>` |
| 주문 취소 | `DELETE /agent/jobs/<id>` — 클로드가 넣은 주문이 아직 기다리는 중일 때만 |
| 결과 받기 | `GET /agent/jobs/<id>/image` (PNG) |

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
lib/gemini-image.js  Gemini 부르는 곳 한 군데 (보조 엔진, 16:9)
lib/call-log.js      엔진 최근 응답 10건 (화면 맨 아래)
lib/photo-prompt.js  실사 기본 문구
lib/store.js         /data 볼륨 위 파일 저장 (주문·후보 그림·기준 얼굴·장부)
public/              로그인 쪽, 그림 공장 화면
test/smoke.js        가짜 Meta 로 전체를 돌려 보는 시험 (`npm test`, 돈 안 나감)
```
