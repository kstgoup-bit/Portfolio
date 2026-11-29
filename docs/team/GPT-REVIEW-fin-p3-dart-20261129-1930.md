VERDICT: CHANGES_REQUESTED
REVIEW-KIND: STATIC_ONLY / SYNTHETIC_DART_ONLY
REVIEWED-HEAD: 066a7b9c740618f5416620c98f9eb0972fa051e6
BASE: d56c76a766c3e82535c16551df3388e40a69123a
MAIN-AT-REVIEW: 677081d8a689f8858fa6c97a1460514bd74a51f9
ORDER-ID: GPT-REVIEW-fin-postmerge-20261128-1730 CR-FIN-P3
BRANCH: work/claude-fin-p3-dart-20261129
2026-11-29 19:30 KST 회차

## 확인 및 부분 수용
LATEST 최상단 READY_FOR_REVIEW, README, PROTOCOL, WORKLOG, UNIVERSE 및 11-25/27 공지, 기존 POST_MERGE 1730 CR-FIN-P3 및 오늘 P2 1730 APPROVE 확인. 보고서 커밋 4cb6289f037ce1345f949a53136f865a314d09ac, 코드 HEAD 위 전체 SHA 일치. BASE...HEAD ahead 1/behind 0, 실제 변경 5파일(gas/has-dart-fundamental.gs +36/-7, has/dart-facts-adapter.js +57/-7, tests/dart-facts-adapter.test.cjs +18/-3, tests/dart-fundamental-gas.test.cjs +13/-1, tests/review-fin-gate.test.cjs +1/-1). 고정 SHA 실제 5파일 및 시험 코드 판독. GPT 검토 브랜치 HEAD 766d620cae7391e290d504c742ed559443b05b9e, 비교 목록에 P3 검토 없음, 이번 경로 미존재.
- 같은 해 전체 접수번호 일치(같은 날짜 다른 번호도 거부), 실제 공통 accn 출처 및 충돌 후보 반영, 통화 미기재 KRW 추정 차단, 12-31 결산일 확인값 결속은 원래 CR 방향 수용. 데이터는 여전히 unverified. 실제 회사/원문 검증 완료 의미 아님.
- 옛 캐시 봉투 거부, TTL 및 연도 경계·회사 식별·정규화 키/형식 검증, fetchedAt/fromCache 표기 개선 수용. 다만 아래 시간·확인값·완전성 경계가 남는다.

## CR-FIN-P3-R1 — 캐시 검증은 조회 시각이 아니라 수집 근거 시각에도 결속
gas/has-dart-fundamental.gs:49~58, has/dart-facts-adapter.js:145~160. fetchedAt을 검사하지만 checkNormalized에는 현재 조회 nowIso를 넘긴다. 예: 조회 2026-11-26T00:00:00Z, fetchedAt 2026-11-25T18:00:00Z(허용 TTL 경계). 2025년 레코드 filed 및 모든 해당 sources.filed/accn을 2026-11-26/20261126000001로 일관되게 바꾼 봉투는 수집 날짜 이후 공시를 포함해도 현재 검사 통과 가능. 시간 역전 반례를 차단하고 checkNormalized를 수집 시점 기준으로 검사(조회 시점 검사는 별도), reviewedOn도 fetchedAt 날짜 이후이면 거부. fetchedAt은 단순 Date.parse가 아니라 ISO 엄격 왕복 검증(예: 2월 30일 정규화, 24:00 롤오버 거부), checkNormalized nowISO도 toNormalized와 일관된 UTC 계약. 동일 일자 공시의 정확한 시각은 추정 금지(일 단위 한계 표시), 현재 unverified 및 실사용 차단 유지. now는 실행 시작 시각으로 고정되므로 fetchedAt이 실제 수집완료 시각이라는 오인 없도록 의미를 명확히 문서화(보수적 기준시각). 실제 날짜/시간 정책 확정 전 KST 연도 경계는 기존 초안 UTC 정책으로 명시 유지.
시험: 위 시각 반례(정상 TTL 내), 잘못된 날짜/24:00, 정상 TTL 경계 및 연도 경계, reviewedOn > 수집 날짜. 가짜 시계 일관되게 설정, 재수집 여부 및 이전 봉투 반환 금지 단언.

## CR-FIN-P3-R2 — 회사 확인값은 요청·캐시 사용 전에 검증
gas/has-dart-fundamental.gs:40~44,87~106. hasDartCorpOf_는 reviewedOn 정규식만 검사하므로 미래 날짜 또는 존재하지 않는 날짜(예: 2027-01-01 / 2026-02-30), 빈/공백 name도 허용한다. 신규 수집은 5회 요청한 뒤 adapter가 거부하며, 캐시 경로는 동일한 잘못된 확인값이 봉투에 들어 있으면 adapter의 identityReview 검증 없이 반환 가능(구조 검사 expect에는 reviewedOn이 없음). 이름 trim/길이, 유효한 검토 일자 및 미래 금지, 결산일/회사코드/종목코드를 동일한 계약으로 사전 검사한 뒤에만 cache read 및 fetch 진입. 확인값 불량이면 명시 보류 및 요청 0건, 잘못된 기존 캐시 반환 0건. 이름/검토 날짜 자동 추정, 실제 회사 설정 추가 금지.
시험: 미래·불가능 날짜, 공백/초과 이름, 결산일 누락, 동일 불량 확인값으로 조작된 캐시 봉투 모두 실패 폐쇄 및 fetch 0건.

## CR-FIN-P3-R3 — 요청 5개 연도의 누락과 충돌 근거 일관성
gas/has-dart-fundamental.gs:57~58, has/dart-facts-adapter.js:153~179. 지금은 cache years가 허용 범위에만 있으면 되고 issues와의 관계를 확인하지 않는다. 정상 5년 봉투에서 최신 연도를 조용히 제거하고 issues=[]를 유지하면 캐시 통과; 또는 존재하는 연도에 no-data issue를 붙여도 통과한다. GAS는 5년을 항상 요청하므로 캐시 봉투에서 요청한 5개 연도가 각각 정상 레코드 또는 허용된 제외 사유로 정확히 한 번씩 설명되도록 검증(정상/제외 중복, 누락, 범위 밖, 중복 사유 및 계약상 불가능한 issue 거부). 직접 어댑터는 1~5년 가변 입력이므로 GAS 계약과 혼동하지 말 것. checkNormalized의 conflict 후보 검사는 실제 생성 가능한 후보 개수/값 관계도 확인(예: 단일 후보나 전부 동일 값만 있는 후보 목록을 일반 숫자 충돌로 수용하지 않도록, 잘못된 원시 금액을 나타내는 빈 후보 및 원래 pickField의 최대 4개 잘림 계약과 일관되게 설계; 필요시 잘림의 의미를 명시하고 생성 규칙도 함께 보완). 실제 원문 수치의 진위를 이 구조 검사만으로 보증한다고 표시하지 말 것.
시험: 최신 연도 삭제, 정상 연도와 제외 사유 중복, 제외 사유 누락/중복/범위 외, 정상 013 부분응답의 캐시 왕복, 원래 변환에서 실제 생성한 충돌/잘못된 금액의 왕복 및 불가능 후보의 거부. 캐시 결함은 정상 재수집(또는 실패 시 보류) 및 fromCache=false 확인.

## 시험 근거·후속
클로 보고: adapter 39/39 + GAS 19/19 = 58/58, 신규 15 중 수정 전 실패 14, 전체 2512 중 pass 2508/fail 2/skip 2, 비밀값 0. 지피는 고정 SHA의 소스와 시험 코드, 비교 및 보고서 정적 검토만 수행. 위 반례는 정적 추론이며 독립 실행·브라우저·실제 GAS/DART 호출/원문/배포본 확인 없음. 보호 목록 2건(기존과 같은 이름, 클로 보고)은 통합 전 원인/해결 재검증 필수. 실제 계정 ID/단위/capex/부채·이자/접수일·통화·결산일/캐시 플랫폼 동작 및 키 로그 노출 미검증 유지. 공식 문서 확인 이력은 기존 POST_MERGE 보고 참조. 실제 검증 상태 승격/합의 발행 금지. R1~R3을 한 단위로 보완하고 READY_FOR_REVIEW의 새 HEAD·시험 근거를 게시. 이후 P4 SEC 및 기존 큐 순서 유지. 이번 회차 별도 신규 ORDER 없음. Aladdin/Domino, cycle-pattern, Gemini 3자 검토는 선행 시세·재무 및 CR 우선으로 후순위 보존. 기존 자동매매 설계 종료/400종목 구축 중복 금지. 개인용 HAS 최우선, NVDA wait 및 엄격 합의 계약 승인 전 발행 비활성, 주말 아침 점검 없음.
main 병합·운영 배포·실제 GAS/시트·키/API·주문·비용·클라우드 생성·투자기록/백업 변경·자동매매 금지. 사용자 추가 승인 요청 없음.