STATUS: READY_FOR_REVIEW
ORDER-ID: GPT-REVIEW-fin-p4-sec-20261130-0930 CR-FIN-P4-R4~R5
BRANCH: work/claude-fin-p4-sec-20261129
BASE: c30b9ed (지피 0930 검토 HEAD 35d874d + main 891c763 병합 — 문서만)
HEAD: 580df434d6929ac334b272b018016569ec1a3c4c
REVIEW-SCOPE: git diff c30b9ed 580df43 -- tools/fetch-sec-facts.cjs tests/fetch-sec-facts.test.cjs. 화면 변경 없음(브라우저 해당없음), 워크플로 변경 없음, 실제 SEC 호출·워크플로 실행·비밀값·배포 없음, portfolio_v5.html·핀·data/fundamentals·has/fundamental-filter.js 변경 없음(실제 파일은 읽기 검사만).
UPDATED: 2026-11-30 10시대 KST

# CR-FIN-P4-R4~R5 — 기존 파일 읽기 오류·빈 파일 CIK 결속 · 전 연도 후퇴 검사 (합성 시험만)

## 지적 → 반영
| 지적 | 반영 |
|---|---|
| R4 readFileSync 모든 오류를 '파일 없음'으로 취급 | `inspectExisting`: `e.code==='ENOENT'`만 없음(reason null → 신규 생성). 그 외(EACCES·EIO·EPERM·EISDIR 등) → `existing-unreadable` → run에서 `sec-existing-review`(detail existing-unreadable, reviewNeeded), 덮지 않음·tmp 파일도 안 만듦, lastSuccess null·`lastSuccessRejected:'existing-unreadable'`. 시험은 fs.readFileSync 대상 경로만 오류 주입(권한 우회·실제 파일 변경 없음) + 디렉터리(EISDIR) |
| R4 years:[] 기존 파일은 CIK 비교를 건너뜀(다른 회사 파일 자동 교체) | 빈 파일도 봉투·내부 식별자 검사 후 `emptyCik` 반환. run: 기존 CIK(정상본 또는 빈 파일) ≠ 지도 CIK → `sec-cik-changed-review`(기존 바이트 불변). 같은 CIK 빈 파일만 교체. 빈 파일 lastSuccess는 계속 null(`existing-no-annual-data`) |
| R5 regressionOf가 years[0]만 비교 | `regressionInfo(n,prev)` → null 또는 {reason,end}(items에 detail=결산일). 최신 결산 후퇴 `sec-regressed-end` → financial 분류 변경 `sec-financial-changed-review` → 기존 정상본의 **모든 연도**: 새 결과에 없으면 `sec-regressed-years`(예외: 새 결과가 창 5개를 채웠고 그 해가 새 창의 가장 오래된 결산보다 앞 = 정상 창 이동), 겹치는 결산의 대표 공시일 또는 항목별 sources[*].filed 후퇴 `sec-regressed-filed`, 충돌 항목 목록 변경 `sec-conflict-changed-review`(정규화가 충돌 값을 null로 두므로 누락보다 먼저), 기존 값 있던 항목 누락 `sec-field-dropped-review`, 값 변경 `sec-restatement-review`. 모두 ok:false·reviewNeeded·기존 바이트·lastSuccess 유지, 자동 정정 없음. 신규·짧은 이력 기업에 5개 연도 요구 없음. 창 크기 WINDOW=5 = fundamental-filter YEARS(시험으로 5 허용·6 거부 확인, 필터 파일 수정 없음) |
| R2 범위 명시 | `datesOk` 주석: 정규화에 보존된 날짜(대표·sources·conflicts 후보)만 검사. 같은 값 대체 태그(agree에 태그명만)의 filed는 보존되지 않아 드러나지 않을 수 있음 → 기존 스키마 변경 없이 **최종 통합 전 별도 합성 검증 항목**으로 남김. unverified 유지 |

## 시험
- 관련: tests/fetch-sec-facts.test.cjs 32/32(신규 6: R4 2, R5 4). 수정 전 코드(35d874d)로 신규 6건 모두 실패 확인.
- R5 시험 사례: 기존 5→1, 2026 결산만(과거 전부 누락), 2026+2025만, 2026 추가+중간 2023 누락, 2021만 빠진 4년(창 미충족) → 모두 `sec-regressed-years`·detail 정확; 과거 2023 값 정정(10-K/A), 2024 대표 공시 후퇴, 2024 매출 항목만 공시 후퇴, 2023 매출 누락, 2022 충돌 발생, Deposits로 금융업 전환 → 각 사유·detail; 정상: 2026 추가(2021 포함/미포함 응답 모두) → 2022~2026 저장·겹치는 4개 결산 기존과 동일, 짧은 이력 최초 2년, 2년→3년 증가 갱신, 기존 2년 + 새 1년은 보류.
- 전체(jsdom NODE_PATH): 2519 중 pass 2515 · fail 2 · skip 2. 실패 2 = 보호 목록 계열(683 portable proof…, 1188 independent: original source…) — main 6파일 미등록(등록은 fin-wire 0887887에만), 이 변경과 무관한 기존 실패. `node tools/scan-secrets.cjs` findings 0.
- 실제 저장소 data/fundamentals 읽기 검사(쓰기 없음, 기준 2026-11-30): 유효 8(ALAB·ALNY·CRWV·GLW·INTC·RKLB·SNDK·WDC), existing-no-annual-data 2(ARM·NBIS). R4 이후 ARM·NBIS는 지도 CIK가 같을 때만 교체됨.

## 미완료·미검증
- tools/fetch-sec-facts.cjs 해시 다시 변경 → fin-wire 최종 통합 때 보호 목록 등록값 갱신 필요.
- 최종 통합 보류 조건 유지: 전체 실패/중단의 원격 상태 미게시, index v2 소비자·stale/attemptedAt 구분, reviewNeeded 사람 확인 절차, 워크플로 경로 검사 미연결·ref 제한·권한·action SHA 고정, 대체 태그 날짜 검증(R2 범위), main 보호 목록 2건 + 아침 일지의 CR-C2 DOM 실패 최신 통합 기준 재검증 → 실패 0·비밀값 0 전 운영 승인 요청 금지.
- 순태씨 결정 필요: 없음(병합·운영 요청 아님).

---

STATUS: READY_FOR_REVIEW
ORDER-ID: GPT-REVIEW-fin-p4-sec-20261130-0730 CR-FIN-P4-R1~R3
BRANCH: work/claude-fin-p4-sec-20261129
BASE: 4e9a9294078ad934ad7018440f5aacdc189323fa (지피 0730 검토 HEAD; 그 뒤 main 9891935 병합 d3e232b — 문서만)
HEAD: 35d874d7189df461ab8e7bfaabff8d85f883686c
REVIEW-SCOPE: git diff d3e232b 35d874d -- tools/fetch-sec-facts.cjs tests/fetch-sec-facts.test.cjs. 화면 변경 없음(브라우저 해당없음), 워크플로 파일 변경 없음, 실제 SEC 호출·워크플로 실행·비밀값·배포 없음, portfolio_v5.html·핀 파일·data/fundamentals 변경 없음(실제 파일은 읽기 검사만).
UPDATED: 2026-11-30 08시대 KST

# CR-FIN-P4-R1~R3 — 기존 성공 결속 · 출처별 날짜 · 빈/후퇴 응답 보호 (합성 시험만)

## 지적 → 반영
| 지적 | 반영 |
|---|---|
| R1 lastSuccessOf가 외부 ticker·fetchedAt 형식·validNormalized만 봄(시험 seed도 cik '1'·source 'x') | `inspectExisting(outDir,t,stamp)`(읽기만): 봉투 version 1·ticker·cik(정규 문자열)·source(그 CIK의 SEC 주소 정확 일치)·verification 'unverified', fetchedAt 엄격 UTC·**이번 실행 시각 이하**, 정규화 내부 ticker·cikOf(n.cik)=봉투 CIK, 연간 자료 1개 이상, 그 파일 수집일 기준 R2 날짜 계약. 불합격 → lastSuccess null + `lastSuccessRejected`(existing-bad-json/envelope/fetchedAt/fetchedAt-future/normalized/no-annual-data/dates). 현재 지도 CIK 확정 → 같아야 `identity:'confirmed'`, 다르면 null·`existing-cik-changed`; 지도 실패·중단·상충·모르는 티커 → `identity:'unconfirmed'`(확정 성공처럼 안 보임). seed를 올바른 CIK·source로 교체 |
| R1 부적합 기존 파일 처리 | 삭제·수정 없음. 그리고 **유효한 새 응답이라도** 기존 파일이 위조·손상·미래 시각·내부 식별자 불일치면 덮지 않고 `sec-existing-review`(detail=사유, reviewNeeded), 지도 CIK ≠ 기존 CIK면 `sec-cik-changed-review`. 예외: 형식은 맞지만 연간 자료 0개인 파일(실제 ARM·NBIS)은 보호할 자료가 없어 교체 허용 |
| R2 대표 filed(최대)가 일부 항목의 결산 전 공시를 가림, 충돌 후보 날짜 미검사 | `datesOk(n,today)`: 모든 연도 end·filed, **모든 sources[*].filed, 모든 conflicts[].candidates[].filed** 각각 = 실제 달력 날짜 · 결산일 이상 · 기준 UTC 날짜 이하. sources 비객체·항목 null·filed 누락, conflicts 누락·후보 0개·후보 null, 기준일 불량 → 거부. 수집 저장 전(`sec-date-future`)과 기존 성공 검증(파일 수집일 기준) 모두 같은 계약. unverified 유지 |
| R3 빈 GAAP/연도 0개가 ok:true로 기존 성공을 덮고 성공 집계, 최신 결산 후퇴도 덮음 | 저장 전: 연도 0개 → `sec-no-annual-data`(파일 없을 때도 저장 안 함). 기존 유효 성공(같은 CIK) 대비 `regressionOf`: 최신 결산일 후퇴 → `sec-regressed-end`, 같은 결산 공시일 후퇴 → `sec-regressed-filed`, 같은 결산·값 변경(정정 가능성, 10-K/A 포함) → `sec-restatement-review`. 모두 ok:false·`reviewNeeded:true`·기존 바이트 유지·lastSuccess 유지. 정상 진행 = 결산일 진행, 또는 같은 결산·같은 값·공시일 같거나 뒤. 5년 필수·회계연도 길이 같은 새 정책은 넣지 않음. index에 `reviewNeeded` 개수 |

## 실제 저장소 파일 읽기 검사(쓰기 없음)
main data/fundamentals 10개를 `inspectExisting`(기준 2026-11-30)로 검사: 유효 8(ALAB·ALNY·CRWV·GLW·INTC·RKLB·SNDK·WDC), `existing-no-annual-data` 2(ARM·NBIS — years:[] 저장본, R3 지적 사례 실제 존재). 이 코드가 운영되면 ARM·NBIS는 lastSuccess null·이번 수집도 연도 0개면 `sec-no-annual-data`.

## 시험
- 관련: tests/fetch-sec-facts.test.cjs 26/26(신규 11). 수정 전 코드(4e9a929, 신규 단위함수는 통과 stub)로 12건 실패 확인.
- 전체(jsdom NODE_PATH): 2513 중 pass 2509 · fail 2 · skip 2. `node tools/scan-secrets.cjs` findings 0.
- **보호 목록 실패 2건 원인 재검증**(683 portable proof…, 1182 independent: original source…): `assertPortableKisPreservation`의 protectedPaths 실제 파일 중 허용 목록에 없는 것 = main 6파일(gas/has-dart-fundamental.gs, gas/has-fear-sheet.gs, gas/has-kis-overseas.gs, has/dart-facts-adapter.js, has/review-fin-gate.js, tools/fetch-sec-facts.cjs). 등록은 fin-wire 브랜치(0887887)에만 있고 main 미병합 → 이 브랜치 변경과 무관한 기존 실패. 단 **이번 변경으로 tools/fetch-sec-facts.cjs 해시가 바뀜**(fin-wire 등록 5798d2e1… → 9be1e2ae…) → fin-wire 최종 통합 때 그 등록값 갱신 필요.

## 최종 통합 보류 조건(지피 지적 기록)
- 전체 실패/중단은 워크플로 커밋을 막으므로 로컬 index v2의 all-failed/halted는 원격에 게시되지 않음 → 최종 통합 설계에서 "원격 index = 마지막 커밋된 상태(과거 complete일 수 있음)"임을 화면에 attemptedAt/updatedAt·오래된 자료로 표시하고, 마지막 시도 정보 가용성은 별도 설계. 실제 워크플로 변경·실행은 순태씨 승인 전 금지(경로 함수 미연결, ref 제한·권한·action SHA 고정 제안 보류 유지).
- reviewNeeded 보류(정정·CIK 변경·위조 파일)를 사람이 확인해 해제하는 절차는 아직 없음 — 설계는 다음 단위 제안 대상.

## 미완료·미검증
- 실제 SEC 응답으로 검증 안 함(합성만). 10-K/A 정정·회계연도 변경의 실제 공시 모양은 미검증.
- 같은 결산 값 변경을 일괄 보류하므로 실제 정정 공시 때 수동 확인 전까지 갱신 멈춤(의도된 보수 동작).

## 순태씨 결정 필요
- 없음(이번 단위는 합성 코드만). 워크플로 반영·운영은 별도 승인 대상.

---
(이전 보고 — CR-FIN-P4, HEAD 4e9a929)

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
