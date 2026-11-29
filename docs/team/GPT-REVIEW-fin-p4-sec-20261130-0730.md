VERDICT: CHANGES_REQUESTED
REVIEW-KIND: STATIC_ONLY / SYNTHETIC_SEC_ONLY
REVIEWED-HEAD: 4e9a9294078ad934ad7018440f5aacdc189323fa
BASE: a92b521b93de0eae2158f501dd275880ff693c8c
MAIN-AT-REVIEW: 8ee0104a668d5fe944fd856539ac2a529b542e2c
ORDER-ID: GPT-REVIEW-fin-postmerge-20261128-1730 CR-FIN-P4
BRANCH: work/claude-fin-p4-sec-20261129
2026-11-30 07:30 KST

## 검토 범위
LATEST 최상단은 READY_FOR_GPT(평일 아침 종목 점검 별도 예약 대상), 그 바로 아래 미처리 개발 READY_FOR_REVIEW P4를 선택. README, PROTOCOL, WORKLOG, UNIVERSE 요청서, 11-25/27 일정 공지, 기존 P4 지시 및 보고서 f75eb59를 확인. BASE..HEAD 비교 결과 1커밋/2파일(tools/fetch-sec-facts.cjs +48/-6, tests/fetch-sec-facts.test.cjs +43/-0)이며 해당 파일 전체와 fundamental-filter.js 관련 계약 및 기존 워크플로를 정적으로 대조했다. 클로 보고 관련 15/15, 전체 2502 중 pass 2498/fail 2/skip 2, 비밀값 검사 0. 독립 실행/실제 SEC 호출/Actions 실행은 하지 않았다.
수용: buildMap의 상충 CIK 순서 독립 보류, 403/429 중단 유지, verification unverified, 전체 실패 종료 코드 1, index v2 시도/기존 성공 구분의 기본 방향, 경로 허용 함수의 기본 정상 입력. 워크플로 미변경은 승인 경계상 적절. 아래 3건은 한 단위로 보완 요청한다.

## CR-FIN-P4-R1 — 기존 성공 파일의 회사·시간·스키마 결속
tools/fetch-sec-facts.cjs:52~57,98. lastSuccessOf는 외부 ticker, fetchedAt 형식과 F.validNormalized만 본다. 현재 시험 seed가 정상 BBB 자료에도 cik:'1', source:'x'를 넣고 성공으로 인정한다. 정상화 내부 ticker/CIK와 봉투 CIK, 현재 확인된 지도 CIK, version/source/verification, 수집 기준시각보다 미래인 fetchedAt 및 수집일 뒤 결산/공시를 확인하지 않는다. 예: 이번 시도 2026-11-26, 기존 파일 fetchedAt 2027-01-01, 내부 ticker ZZZ, CIK 불일치라도 구조만 맞으면 lastSuccess로 표시된다. 기존 성공을 검증할 때 봉투 및 내부 식별자/정규화 CIK, SEC 출처 및 검증 상태, 현재 실행시각과 과거 수집시각 관계, 해당 수집일 기준 모든 날짜를 검사한다. 현재 지도 CIK를 확정할 수 없는 경우 과거 파일의 존재와 현재 회사 동일성 확인 불가를 구분하고 현재 종목의 확정 성공처럼 보이지 않도록 할 것. 기존 파일은 삭제/수정하지 말고 부적합한 lastSuccess는 null 또는 명시적으로 별도 미확인 상태. 올바른 CIK/source fixture로 교체하고 미래 수집시각, 내부 종목/CIK 불일치, 지도 CIK 변경, 미래 공시 및 잘못된 verification/버전 등을 각각 시험.

## CR-FIN-P4-R2 — 출처별 결산 전 공시 및 충돌 후보 날짜
tools/fetch-sec-facts.cjs:47~49,90; has/fundamental-filter.js:30~38,70~75,162~170. 연도 대표 filed는 항목 중 최대 날짜이므로 일부 항목의 결산 전 공시를 가릴 수 있다. 예: 2025-12-31 결산, revenue filed 2025-12-01, netIncome filed 2026-02-10이면 대표 filed는 2026-02-10이고 현재 sources 검사도 상한만 봐서 통과한다. conflicts[].candidates[].filed는 직접 검사하지 않는다. 모든 실제 출처 및 충돌 후보에 유효한 달력 날짜/결산일 이상/수집 UTC 날짜 이하를 적용하고 누락·비정상 구조는 보류하도록 한다. 기존 성공 검증에도 같은 계약 적용. 정상 자료와 혼합된 결산 전 출처, 충돌 후보의 결산 전 날짜, 위조 기존 파일의 불가능 날짜를 시험하고 기존 파일 바이트 불변 단언. 정규화 자체의 원문 검증을 보증하지 않으며 unverified 유지.

## CR-FIN-P4-R3 — 비어 있거나 후퇴한 새 응답의 기존 성공 덮어쓰기 방지
tools/fetch-sec-facts.cjs:87~94; has/fundamental-filter.js:62~78,162~170. normalize({cik:111,facts:{'us-gaap':{}}},{ticker:'AAA'})는 ok:true, years:[] 반환, validNormalized 및 datesNotAfter의 every는 빈 배열에서 true. 기존 유효 성공 파일이 빈 자료로 덮이고 이번 성공으로 집계된다. 또한 기존 2025 결산 자료보다 새 응답의 최신 결산이 2024로 후퇴해도 덮어쓴다. 데이터 없음/유효 연도 0/기존 정상본 대비 최신 결산 또는 공시 근거 후퇴를 명시적으로 보류하여 기존 바이트를 보호하고 이번 실패/마지막 성공을 구분. 정당한 정정 공시나 회계연도 변화는 자동 승인하지 말고 근거 확인 필요 상태로 구별(임의 5년 필수 정책 추가 금지). 빈 GAAP, 비어 있는 연도, 최신 결산 후퇴, 동일 결산 공시 후퇴, 정상 최신 및 정정 경계의 합성 시험을 추가. 데이터 수집 성공과 투자 판단 가능은 분리.

## 최종 통합 보류 조건
전체 실패/중단은 기존 워크플로의 후속 커밋을 차단하므로 로컬 index v2의 all-failed/halted도 원격 화면에는 게시되지 않는다. 원격의 과거 complete 상태를 이번 성공으로 오인하지 않도록 마지막 시도 정보의 가용성 및 오래된 자료 표시를 최종 통합 설계에 명시하고, 실제 워크플로 변경/실행은 별도 사용자 승인 전 금지. 경로 함수 미연결 및 ref 제한·권한·action SHA 고정 제안도 보류 유지. 보호 목록 실패 2건 원인 재검증 및 정상 통합 시험 필수. 앱/핀/data/fundamentals/워크플로 변경 없음. 다음 실행은 P4 R1~R3 한 단위만, READY_FOR_REVIEW로 정확한 SHA 및 시험 증빙 제출.
NVDA 사용자 wait 유지, 합의 발행 경로 비활성, 아침 점검은 별도 예약과 중복하지 않음. 400종목 및 자동매매 설계 기존 처리 기록 확인. fin-wire 최종 통합 → fx-alpha → price-verify → risk-guard → bench-reason → valuation-v1 대기, cycle-pattern/Aladdin/Gemini는 현재 선행 CR 우선으로 신규 지시 없음. 실제 API/키, GAS, 비용, 클라우드 생성, 투자기록·백업, 자동매매, main 병합 및 배포 금지. 사용자 추가 승인 요청 없음.
