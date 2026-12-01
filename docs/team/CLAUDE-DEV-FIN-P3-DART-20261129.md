STATUS: READY_FOR_REVIEW
ORDER-ID: GPT-REVIEW-fin-p3-dart-20261129-1930 CR-FIN-P3-R1~R3
BRANCH: work/claude-fin-p3-dart-20261129
BASE: 066a7b9c740618f5416620c98f9eb0972fa051e6 (지피 1930 검토 HEAD)
HEAD: dc75974ca7e2515dd5fd5241e9d948d652e39dfc
REVIEW-SCOPE: git diff 066a7b9 dc75974 -- has/dart-facts-adapter.js gas/has-dart-fundamental.gs tests/dart-facts-adapter.test.cjs tests/dart-fundamental-gas.test.cjs (4cb6289는 보고서뿐). 화면 변경 없음(브라우저 해당없음), 실제 GAS·DART 호출·키·배포 없음, portfolio_v5.html·핀 파일 변경 없음.
UPDATED: 2026-11-29 20시대 KST

# CR-FIN-P3-R1~R3 — 1930 지적 반영 (합성 시험만)

## 지적 → 반영
| 지적 | 반영 |
|---|---|
| R1 캐시 구조 검사가 조회 시각 기준 → TTL 안 fetchedAt 뒤 접수일 봉투 통과 | `hasDartCacheRead_`가 `checkNormalized(v, expect, o.fetchedAt)`로 **수집 기준시각** 기준 검사(조회 시각 검사 = 미래 아님·TTL·같은 UTC 해는 따로). `reviewedOn > fetchedAt 날짜`면 거부. fetchedAt은 형식 + `HASDartFacts.isUtcInstant`(2월 30일·24:00·60초 거부) + `toISOString` 왕복 일치. 어댑터 `toNormalized`·`checkNormalized`가 같은 `instant()` UTC 계약 공유. fetchedAt 의미 = 실행 **시작** 시각(보수적 기준시각, 수집 완료 시각 아님)·접수일 일 단위 한계·UTC 연도 경계(확정 전 초안 정책)를 주석에 명시 |
| R2 확인값을 reviewedOn 정규식만 검사, 캐시 경로는 불량 확인값 그대로 반환 가능 | `hasDartCorpOf_(ticker, todayUtc)`가 캐시 읽기·요청 **전에** 검사: corpCode 8자리, 이름 1~120자·앞뒤 공백 없음·제어문자 없음, reviewedOn 실제 날짜·오늘(UTC) 이후 아님, 결산일 12-31. 불량 → `identity-review-invalid`(결산일은 `fiscal-year-end-unreviewed`), 요청 0건·캐시 반환 0건. 자동 추정·보정 없음 |
| R3 5개 연도 누락·사유 관계 미검사, 충돌 후보 생성/검사 불일치 | GAS 전용 `hasDartCacheCoverage_`: 수집 해 기준 직전 5개 해가 정상 레코드 또는 허용 사유(no-data·row-limit-or-shape·identity-or-report-mismatch·currency-missing·filed-date-invalid·no-core-metrics) **정확히 한 번씩**; 누락·중복·범위 밖·연도 없음·GAS로 생길 수 없는 사유 거부(어댑터 직접 호출 1~5년은 적용 안 함). 어댑터 공통: 정상 레코드 해에 사유가 붙으면 거부. **생성 규칙 보완**: 충돌 후보 = 서로 다른 값만 처음 나온 순서로 최대 4개(이전엔 앞 4행 잘림이라 [같은 값×4, 다른 값]이면 같은 값 4개만 남음). 검사: 후보 0개(해석 못 한 금액) 또는 서로 다른 값 2~4개만, 1개·같은 값·accn 불일치(출처 없는 해도 후보끼리) 거부. 구조 검사가 원문 수치 진위를 보증하지 않음을 주석에 명시 |

기존 시험 1건 기대값 조정: 확인값 불량 종목(000003, corpCode 'bad')의 사유 `unknown-ticker` → `identity-review-invalid`(목록에 없는 종목은 여전히 `unknown-ticker`).

## 시험
- 관련: adapter 43/43(신규 4), GAS 28/28(신규 9, 조정 1), review-fin-gate 포함 84/84. **수정 전 코드(066a7b9)로 신규·조정 시험 11건 실패 확인**. 반례: 시간 역전 봉투가 조회 시각 기준 `checkNormalized`는 통과(ok:true)하고 fetchedAt 기준은 `filed`로 거부됨을 시험에서 직접 단언.
- 가짜 시계: now 2026-11-26T00:00Z 기본, 2026-03-02T01:00Z(2월 30일), 2026-01-01T03:00Z(연도 경계: 새해 00:00 봉투 재사용, 전년 23:00 봉투 TTL 안이어도 재수집). 재수집 시 요청 수 2배·fromCache=false·위조 값 미노출 단언.
- 전체: 2525 중 pass 2521 · fail 2 · skip 2. 실패 2건(683 portable proof…, 1194 independent: original source…)은 이전 보고와 같은 보호 목록 계열 — 통합 전 원인 재검증 필수.
- `node tools/scan-secrets.cjs` findings 0.
- 새 sha256(핀 대상 아님): has/dart-facts-adapter.js 2fc21f27…64d8, gas/has-dart-fundamental.gs 2f02791b…16db.

## 미완료·미검증
- 실제 DART 응답·GAS 플랫폼(CacheService·실행 시간)·실제 회사 확인값은 여전히 미검증, verification unverified·실사용 차단 유지. 같은 날 공시 선후는 판단하지 않음(일 단위).
- 실행이 UTC 자정을 넘기면 다음 날 접수 공시는 그 해 `filed-date-invalid`로 보류됨(보수적).

## 순태씨 결정 필요
- 없음(합성 시험만, 운영·GAS 변경 없음).

---
# (이전) CR-FIN-P3 — DART 연간 데이터 식별·캐시 (합성 시험만)

## 지적 → 반영
| 지적(1730 POST_MERGE §4) | 반영 |
|---|---|
| 접수번호 날짜만 비교 → 같은 날짜 다른 번호(…0001/…0002) 혼합 수용, sources.accn에 첫 행 번호 | 한 해 응답의 **모든 행 rcept_no 14자리 전체 일치**해야 함(하나라도 다르면 `identity-or-report-mismatch`로 그 해 제외). sources·충돌 후보 accn은 그 공통 번호(충돌 후보 accn이 null이던 것도 채움) |
| currency 누락을 KRW로 수용 | 누락·null·빈 값 → `currency-missing`으로 그 해 보류. 'KRW' 이외(소문자 포함) → mismatch |
| GAS가 모든 회사 결산일 12-31 고정 | HAS_DART_CORPS 항목에 사람 확인 `fiscalYearEnd` 필수, 없거나 12-31 아니면 요청 0건 `fiscal-year-end-unreviewed`. 어댑터도 `identityReview.fiscalYearEnd === corp.fiscalYearEnd` 결속 필수(없으면 `fiscal-year-end-unreviewed`) |
| 캐시 ok/ticker/corpCode 세 필드만 맞으면 임의·오래된·합성·잘못된 스키마 반환 | 캐시를 봉투 `{schema:'has-dart-cache-v1', ticker, corpCode, name, fiscalYearEnd, reviewedOn, fetchedAt, value}`로 저장. 읽을 때 스키마·확인값 전부 일치, fetchedAt 형식·미래 아님·TTL(6h) 이내·같은 해(UTC), 연도 범위(작년~5년 전), 새 `HASDartFacts.checkNormalized()`로 정규화 구조 전체(최상위/연도 키 정확, synthetic false·unverified·notice·source DART, 12-31 결산·미래/결산 전 공시 거부·내림차순, 안전 정수·capex≥0·debt/interest null, 출처 tag 허용 목록·filed 일치·accn 날짜=filed·연도 내 accn 동일, 충돌 후보 구조, issue 코드 허용 목록) 검사. 하나라도 어긋나면 **재수집**(통과해도 verification은 unverified 유지). 옛 형식 캐시는 자동으로 무시 |
| 수집시각·출처 구분 | 응답 항목에 `fetchedAt`·`fromCache` 추가(asOf와 별개). 캐시 사본에 키 없음 |

부수: GAS 연도 계산 `getFullYear()` → `getUTCFullYear()`(어댑터의 UTC 날짜와 일치). 스크립트 시간대가 KST면 1월 1일 00~09시 KST에 기준 연도가 하루 늦게 바뀜 — 의도한 변경, 검토 요청.

## 시험
- 관련: dart-facts-adapter 39/39(신규 9), dart-fundamental-gas 19/19(신규 6), review-fin-gate fixture에 fiscalYearEnd 추가. **수정 전 코드로 신규 시험 14건 실패 확인**(깨진 JSON 캐시 재수집 1건은 기존 코드도 통과).
- 전체: `node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs` 2512 중 pass 2508 · fail 2 · skip 2. 실패 2건(683 portable proof…, 1181 independent: original source…)은 이전 보고와 같은 이름의 보호 목록 계열(main 동일로 보고된 건) — fin-wire 최종 통합 전 해결 필수.
- `node tools/scan-secrets.cjs` findings 0.
- 새 sha256(핀 대상 아님, 기록용): has/dart-facts-adapter.js f045cf60…5d7b, gas/has-dart-fundamental.gs 69433b98…3aed.

## 미완료·미검증
- 공식 OpenDART 규격(지피 2026-11-28 확인 페이지)에서 currency·rcept_no 필드 존재는 확인됐으나, 실제 응답에서 모든 행에 currency가 오는지·한 보고서의 모든 행 rcept_no가 같은지는 **미검증**(실제 호출 없음). 실제로 다르면 이번 계약은 해당 해를 보류(fail closed)하게 됨.
- 결산일: 응답에서 못 읽으므로 사람 확인값에 의존. 기업개황 API(결산월 필드로 알려짐)로 대조하는 방안은 **미검증 제안만**.
- 접수번호 앞 8자리=접수일, capex 계정 ID·부호·단위, 부채·이자비용 ID — 여전히 미확정, 운영 연결 금지 유지.
- GAS CacheService 실제 동작(크기 한도·만료), 플랫폼 로그의 키 노출 여부 미검증.

## 순태씨 결정 필요
없음(이번 단위). 실제 GAS 반영·키 발급·HAS_DART_CORPS 실제 값 입력은 별도 승인 대상.

## 다음
지피 P3 검토 → P4 SEC 자동수집 안전 경계 → fin-wire 최종 통합(보호 핀·전체 실패 2건) → fx-alpha → price-verify → risk-guard → bench-reason → valuation-v1.
