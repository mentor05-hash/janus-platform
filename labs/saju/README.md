# 사주 로스트 (로컬 시범판 v0.1)

간지는 코드로 계산하고, 해석만 AI(Claude)가 맡는 사주 분석 앱. 기획서: [`docs/사주앱_기획서_v1_2026-11-27.md`](docs/사주앱_기획서_v1_2026-11-27.md)

> 야누스 플랫폼과 무관한 별도 제품이다. 루트 워크스페이스(`apps/*`, `packages/*`) 밖에 있어 루트 `npm ci`에 영향을 주지 않는다.

## 실행

Node 20 이상.

```bash
cd labs/saju
npm install
npm start                      # http://127.0.0.1:3200
```

- **AI 해석을 쓰려면** API 키를 넣고 실행: `ANTHROPIC_API_KEY=sk-ant-... npm start`
- **키가 없으면** 원국 계산과 "프롬프트 복사"만 동작한다. 복사한 프롬프트를 claude.ai 새 대화에 붙여넣으면 된다.
- 다른 기기(같은 와이파이의 휴대폰 등)에서 열려면 `HOST=0.0.0.0 npm start` 후 `http://<PC IP>:3200`

| 환경변수 | 기본값 | 설명 |
|---|---|---|
| `ANTHROPIC_API_KEY` | (없음) | Claude API 키 |
| `SAJU_MODEL` | `claude-opus-5-5` | 해석 모델 |
| `SAJU_EFFORT` | `medium` | `low`·`medium`·`high`·`xhigh`·`max` |
| `PORT` / `HOST` | `3200` / `127.0.0.1` | 서버 주소 |

## 터미널 만세력

```bash
npm run chart -- 1990-05-15 14:30 M 서울
npm run chart -- 1987-07-01 00:30 F 부산          # 서머타임 + 자시 경계 → 후보 2개
npm run chart -- 1985-03-02 모름 F 대구 --lunar    # 음력, 시간 모름
npm run chart -- 1990-05-15 15:00 M 서울 --approx  # 시간 대략 → ±1시간 시주 대안
npm run chart -- 1990-05-15 14:30 M 서울 --json    # 엔진 원본 JSON
```

## 검증

```bash
npm test          # 엔진 단위 테스트 16개 (독립 구현과 무작위 4,000건 대조 포함)
npm run typecheck

# 키 없이 해석 파이프라인 전체를 확인하는 브라우저 E2E (목 Claude 서버 사용)
npx tsx scripts/mock-claude.ts &
ANTHROPIC_BASE_URL=http://127.0.0.1:3299 ANTHROPIC_API_KEY=mock npm start &
NODE_PATH=$(npm root -g) node scripts/e2e-smoke.mjs   # Playwright 전역 설치 필요
```

## 구조

```
src/engine/       만세력 엔진 (순수 함수, LLM 호출 없음)
  constants.ts    간지·지장간·십성·합충형파해·신살 표
  time.ts         tzdb 표준시·서머타임, 진태양시(경도+균시차)
  solarTerms.ts   절입 시각(lunar-javascript), 음력→양력
  chart.ts        원국·후보·파생값·대운·세운
  cities.ts       출생지 경도표
src/interpret/    해석 계층
  prompts.ts      시스템 프롬프트·섹션·톤·복사용 프롬프트
  service.ts      Claude 스트리밍 호출(섹션별, 캐시, 거절 시 fallback)
  validate.ts     출력 검증(엔진에 없는 간지·틀린 세운 표기)
src/server.ts     node:http 서버 (정적 UI + JSON API + SSE)
src/cli.ts        터미널 만세력
public/           웹 UI (빌드 없는 바닐라 JS)
scripts/          목 Claude 서버, 브라우저 E2E
```

## 개인정보

출생 정보와 사건은 서버 메모리에서만 처리하고 로그·디스크에 남기지 않는다. 해석할 때만 이름 없이 Claude API로 전송한다.
