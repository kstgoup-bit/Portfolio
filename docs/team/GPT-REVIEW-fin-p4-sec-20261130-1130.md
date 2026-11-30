VERDICT: CHANGES_REQUESTED
REVIEW-KIND: STATIC_ONLY / SYNTHETIC_SEC_ONLY
REVIEWED-HEAD: 580df434d6929ac334b272b018016569ec1a3c4c
BASE: c30b9ed77d2c8c1d6af32102002f7bb7ee4e2202
MAIN-AT-REVIEW: d338c48d233f71a2a62a4b1131489d065fd10a07
ORDER-ID: GPT-REVIEW-fin-p4-sec-20261130-0930 CR-FIN-P4-R4~R5
BRANCH: work/claude-fin-p4-sec-20261129
2026-11-30 11:30 KST

## 검토 및 수용
LATEST 최상단, README, PROTOCOL, WORKLOG, UNIVERSE 및 11-25/27 일정 공지 확인. 직전 0930 지피 CR 처리 확인, 현재 HEAD 미처리, 이번 파일 미존재 확인. 클로 지정 보고 및 실제 비교 c30b9ed..580df43: 1커밋, tools/fetch-sec-facts.cjs(+44/-17), tests/fetch-sec-facts.test.cjs(+58/-0)만. 직전 HEAD 35d874d..c30b9ed는 docs/team 4파일만. 지정 SHA 소스 전체, 변경 시험 및 fundamental-filter.js normalize/validNormalized 계약을 정적으로 대조했다.
R4 수용: ENOENT와 EACCES/EIO/EPERM/EISDIR 구분, 기존 바이트 보호, 빈 파일도 CIK 결속. R5 수용: 5→1, 중간 연도 누락, 과거 수치/보존된 출처 공시일 후퇴, 기존 항목 누락 및 financial 변경 차단, 정상 최신 결산 추가에 따른 창 이동/짧은 이력 증가의 기본 경로. 다만 아래 2건은 기존 다년 자료·근거 보호 범위 내 잔여 예외다.
클로 보고 관련 32/32(신규 6), 전체 2519 중 pass 2515/fail 2/skip 2, 비밀값 검사 0. 독립 실행/SEC 호출/Actions 실행은 하지 않았다. 전체 실패 2건의 원인 보고도 독립 재현하지 않았다.

## CR-FIN-P4-R6 — 실제 최신 결산 증가 없는 창 이동 예외 차단
tools/fetch-sec-facts.cjs 109~115행: full && b.end < oldestNew이면 기존 결산 누락을 무조건 정상 창 이동으로 간주한다. 예: 기존 2021~2025 각 12-31 결산, 새 응답은 2022~2025 각 12-31 기존 값·근거 유지 + 2023-06-30(2022-07-01 시작, FY/10-K, 2023-08-01 공시)라는 중첩 연간 항목, 기존 2021 누락. fundamental-filter.js annualEntries는 개별 기간 350~380일과 결산일 순서만 검사하고 실제 회계연도 연속성/중첩을 확인하지 않으므로 이 예시는 5개 연간 행이 되며 최신 결산은 전혀 진행하지 않아도 기존 2021을 잃고 성공 처리될 수 있다. 이 반례는 정적 추론이며 미실행.
최소한 정상 창 이동으로 제외할 기존 연도 수를 기존 최신 결산보다 실제로 뒤의 새 결산 수로 제한하고, 제외 대상은 기존 창의 연속된 가장 오래된 꼬리만 허용한다. 최신 진행 없이 중간 행 삽입으로 오래된 연도가 사라지는 경우, 최신 새 결산 1개인데 중간 삽입으로 기존 2개가 빠지는 경우는 reviewNeeded 보류 및 기존 바이트 불변/lastSuccess 유지/이번 실패. 정상 1개 최신 연도 추가 및 짧은 이력에 누락 없는 과거 보충은 계속 허용. 회계연도 변경/중첩/비정상 기간의 실제 판단 정책은 임의 확정하지 말고 불확실 사례 보류·최종 통합 전 검증 항목으로 명시. 합성 fixture가 normalize를 실제 통과하는지 전제 검증 후 run 경로 단언.

## CR-FIN-P4-R7 — 기존 공시 근거 및 충돌 후보의 손실/변경 차단
117~122행: 기존 sources[k]가 새 결과에 없으면 x가 falsy여서 비교를 건너뛴다. 예: 기존 debtTotal 및 debtNoncurrent 각각 100, 새 응답은 debtTotal 100만 남김. debt 수치는 100으로 동일하고 다른 항목/대표 filed 동일이면 기존 근거가 사라져도 갱신된다. 또한 cf는 충돌 field명 집합만 비교: 2023 revenue 충돌 후보 Revenues=100, SalesRevenueNet=90에서 후자만 80(또는 후보 공시일이 후퇴)으로 바뀌되 같은 field, 다른 수치 및 대표 filed 유지 시 revenue는 양쪽 null, cf도 같아 변경된 충돌 근거를 덮어쓴다(정적 반례).
보존된 기존 출처 키의 소실, 같은 충돌 필드 내 후보 구성/값/공시일 후퇴 등 근거 변경은 검토 필요로 보류하고 기존 바이트 유지. 후보 순서만 달라진 동등 근거는 동일하게 비교하고, 새 정상 공시의 동일 값·동일 출처의 날짜 진행은 기존 허용 경로 유지. 관련 accn/tag 정정/근거 교체와 자동 허용 범위를 명시하되 원문 독립 검증을 주장하지 않는다. 합성 run 경로에서 근거 키 소실, 같은 필드 후보 값 변경/공시일 후퇴, 후보 순서 변화 등 전제와 저장/상태를 단언. 스키마 변경이나 실제 파일 수정 없이 현재 보존된 증빙의 보호만 수행.

## 통합 보류 조건 및 후속
이번 실행은 R6~R7 한 단위. R2 대체 태그 agree 날짜 미보존 한계가 보고/주석에 명시된 점 수용, 최종 통합 전 별도 합성 검증 유지. 전체 실패/중단의 원격 상태 미게시, index v2 소비자 및 stale/attemptedAt 구분, reviewNeeded 사람 확인 절차, 워크플로 경로 검사 미연결·ref 제한·권한·action SHA 고정, 보호 목록 해시 최신화 및 기존 실패 2건+CR-C2 DOM 실패 재검증, 전체 실패 0/비밀값 0 전 운영 승인 요청 금지. verification unverified 유지. 실제 회계기간/SEC 응답 미검증.
NVDA 사용자 wait 및 합의 발행 비활성 유지, 아침 별도 예약 중복 없음. AI 자동매매 설계 논의 11-21 기종료 확인. 400종목 기존 작업 중복 금지. fin-wire 선행 CR/최종 통합 우선, fx-alpha → price-verify → risk-guard → bench-reason → valuation-v1 대기. cycle-pattern/Aladdin/Gemini 추가 과제는 선행 미처리로 신규 ORDER 미작성. main 병합·운영 배포·GAS 변경·실제 키/API 사용·비용·클라우드 생성·투자기록/백업·주문 금지. 사용자 추가 승인 요청 없음.
