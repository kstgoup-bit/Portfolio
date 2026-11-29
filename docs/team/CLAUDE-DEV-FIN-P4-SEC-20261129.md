STATUS: READY_FOR_REVIEW
ORDER-ID: GPT-REVIEW-fin-postmerge-20261128-1730 CR-FIN-P4 (GPT-REVIEW-fin-p3-dart-20261129-2130 다음 1단위 지정)
BRANCH: work/claude-fin-p4-sec-20261129
BASE: a92b521b93de0eae2158f501dd275880ff693c8c (main)
HEAD: 4e9a9294078ad934ad7018440f5aacdc189323fa
REVIEW-SCOPE: git diff a92b521 4e9a929 -- tools/fetch-sec-facts.cjs tests/fetch-sec-facts.test.cjs. 화면 변경 없음(브라우저 해당없음), 워크플로 파일 변경 없음(제안만), 실제 SEC 호출·워크플로 실행·비밀값·배포 없음, portfolio_v5.html·핀 파일·data/fundamentals 변경 없음.
UPDATED: 2026-11-29 22시대 KST

# CR-FIN-P4 — SEC 자동수집 안전 경계 (합성 시험만)

## 지적 → 반영
| 지적(1730 §5) | 반영 |
|---|---|
| 같은 티커 상충 CIK를 마지막 값으로 덮어씀, 응답 CIK 일치가 잘못 고른 CIK와도 성립 | `buildMap()`: 같은 티커(대소문자 무시)가 서로 다른 CIK로 나오거나 그 티커 행의 CIK가 불량이면 `CONFLICT` → 종목 `sec-ticker-cik-conflict`, **회사 요청 0건**·파일 미작성. 같은 CIK 중복(111/'0000000111')은 상충 아님. 행 순서 4가지로 같은 결과 시험. 지도 자체가 객체 아님(배열·null) → `sec-ticker-map-failed` |
| normalize/validNormalized만으로 공시 미래일·최신성 보증 불가 | 저장 전 `datesNotAfter()`: 결산일·공시일(연도·출처별 filed)이 수집일(UTC 날짜) 뒤이거나 결산 전 공시면 `sec-date-future`, 저장 안 함·기존 성공 파일 유지. 원문 정확성 보증은 아님 → `verification: 'unverified'` 유지 |
| 마지막 성공/이번 시도 실패·갱신일 분리 | index **v2**: `status`(complete·partial·all-failed·halted), `attemptedAt`, `verification:'unverified'`, 종목별 이번 시도(`ok`·`reason`·`checkedAt`, 성공 시 `fetchedAt`·`asOf`)와 `lastSuccess`({fetchedAt, asOf} — 디스크의 기존 성공 파일을 다시 검사해 산출, 손상·다른 티커·불가능 시각·형식 불량이면 null) 분리 |
| 전체 실패인데 halt 아니면 ok true → index만 커밋 가능 | 성공 0건이면 `ok:false`·`reason:'sec-all-failed'` → 종료 코드 1 → 워크플로 커밋 단계 도달 안 함(현재 워크플로 구조상). 예전 성공 파일은 지우지 않음 |
| 워크플로: main 조건·허용 경로만·예상 밖 staged 거부·권한 최소화·action 고정 | **워크플로 파일은 고치지 않음**(운영 변경 = 순태씨 승인 대상). 대신 `checkStagedPaths(paths, tickers)` 순수 함수만 준비(허용 = `data/fundamentals/index.json` + 목록 티커 `.json`; tickers.json·.tmp·하위 폴더·다른 티커·`..` 경로·앱/워크플로 파일 거부) — **미연결**. 아래 제안 참조 |

## 워크플로 변경 제안(미적용, 순태씨 승인 후에만)
1. job에 `if: github.ref == 'refs/heads/main'` (workflow_dispatch로 다른 ref 실행 차단).
2. `git add data/fundamentals` → 허용 목록 파일만 `git add -- data/fundamentals/index.json data/fundamentals/<T>.json…`, 이어서 `git diff --cached --name-only`를 `checkStagedPaths`로 검사해 예상 밖 파일이면 실패.
3. `actions/checkout`·`setup-node`를 커밋 SHA로 고정, checkout `persist-credentials`는 push 단계에만 필요한 범위로 검토(contents:write는 경로 제한이 안 되는 권한이라는 한계 명시).
4. 화면(fin-panel, fin-wire 브랜치)이 index v2의 `lastSuccess`·`status`로 "이번 수집 실패 · 마지막 성공 자료(날짜)"를 구분 표시 — fin-wire 최종 통합 단위에서.

## 시험
- 관련: tests/fetch-sec-facts.test.cjs 15/15(신규 5). **수정 전 코드로 신규 5건 모두 실패 확인**(기존 10건은 그대로 통과 — index v1 기대 없음).
- 반례 전제 단언: `F.normalize`가 미래 공시(2026-12-01)·미래 결산(2027-12-31)을 통과시킴을 먼저 확인한 뒤 수집 단계 거부를 단언.
- 전체: 2502 중 pass 2498 · fail 2 · skip 2. 실패 2건(683 portable proof…, 1171 independent: original source…)은 이전 보고와 같은 보호 목록 계열 — fin-wire 최종 통합 전 원인 재검증 필수.
- `node tools/scan-secrets.cjs` findings 0.
- 새 sha256(핀 대상 아님): tools/fetch-sec-facts.cjs 19afe269…c56f.

## 미완료·미검증
- 실제 SEC 응답·company_tickers.json 실제 상충 사례 유무·GitHub Actions 실행은 미검증(합성만).
- 저장소의 기존 data/fundamentals/index.json은 v1 그대로(다음 워크플로 실행 때 v2로 바뀜 — 운영 반영 시). 현재 v1을 읽는 앱 코드 없음(fin-panel은 종목 파일만 읽음) 확인.
- 공시일은 일 단위, UTC 날짜 기준(한국 아침 실행이라 UTC 전날 — 보수적).

## 순태씨 결정 필요
- 없음(이번 단위). 워크플로 제안 1~3 적용 여부는 운영 반영 때 함께 결정.
