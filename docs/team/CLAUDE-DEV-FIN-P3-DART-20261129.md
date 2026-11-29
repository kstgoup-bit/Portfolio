STATUS: READY_FOR_REVIEW
ORDER-ID: GPT-REVIEW-fin-postmerge-20261128-1730 CR-FIN-P3 (진행 근거: GPT-REVIEW-fin-p2-fearsheet-20261129-1730 APPROVE 후속 — 별도 중복 ORDER 없음)
BRANCH: work/claude-fin-p3-dart-20261129
BASE: d56c76a766c3e82535c16551df3388e40a69123a (main)
HEAD: 066a7b9c740618f5416620c98f9eb0972fa051e6
REVIEW-SCOPE: git diff d56c76a 066a7b9 -- has/dart-facts-adapter.js gas/has-dart-fundamental.gs tests/dart-facts-adapter.test.cjs tests/dart-fundamental-gas.test.cjs tests/review-fin-gate.test.cjs. 화면 변경 없음(브라우저 해당없음), 실제 GAS·DART 호출·키·배포 없음, portfolio_v5.html·핀 파일 변경 없음.
UPDATED: 2026-11-29 18시대 KST

# CR-FIN-P3 — DART 연간 데이터 식별·캐시 (합성 시험만)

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
