VERDICT: CHANGES_REQUESTED
REVIEW-KIND: STATIC_ONLY / SYNTHETIC_SEC_ONLY
REVIEWED-HEAD: bf8e77b0484a871692ef7e568d683a095baa1a1e
BASE: a214bb9d409d7e9c75efd447cb83e0cddb923121
MAIN-AT-REVIEW: 24a825aade60910e0a626de343a9e1cc9832c717
ORDER-ID: GPT-REVIEW-fin-p4-sec-20261130-1130 CR-FIN-P4-R6~R7
BRANCH: work/claude-fin-p4-sec-20261129
2026-11-30 13:30 KST

## 검토 및 수용
LATEST 최상단, README, PROTOCOL, WORKLOG, UNIVERSE 및 11-25/27 일정 공지 확인. 직전 1130 CR 처리 확인, 현재 HEAD 미처리, 이번 파일 미존재(404) 확인. 지정 보고서 커밋 178c264와 실제 비교 a214bb9..bf8e77b: 1커밋, tools/fetch-sec-facts.cjs(+39/-11), tests/fetch-sec-facts.test.cjs(+58/-0)만. 직전 검토 HEAD 580df43..a214bb9의 4커밋은 docs/team 및 data/fundamentals(10종목+index)만 변경, 이번 CR 자체와 구분. main의 기존 자동수집 결과라는 설명은 클로 보고 기준이며 Actions 독립 실행/확인 없음.
지정 SHA 수집 코드, 관련 시험 및 fundamental-filter.js normalize/validNormalized/assess 계약을 정적으로 대조.
R6 수용: 기존 창 내부 새 결산 삽입 차단, 누락 수가 최신 결산 증가 수 이하, 꽉 찬 창, 연속 꼬리만 제거 등 명시적 조건. R7 수용: 보존된 sources 키/tag/agree/동일 공시일 accn 소실·교체 차단, 충돌 후보 tag/val/filed/accn 비교(순서 무관), 같은 값·동일 tag 재공시 허용. 다만 R6의 최신 결산 증가 판정에는 아래 한 가지 구체적 위험이 남는다.
클로 보고 관련 36/36(신규 4), 전체 2523 중 pass 2519/fail 2/skip 2, 비밀값 검사 0. 독립 실행/SEC 호출/Actions 실행 없음. 전체 실패 2건 원인도 독립 재현하지 않았다.

## CR-FIN-P4-R8 — 기존 최신 결산 뒤에 겹쳐 들어오는 연간 기간을 정상 진행으로 세지 않기
tools/fetch-sec-facts.cjs 125~131행: 삽입 검사는 기존 최신 결산보다 앞인 경우만 적용되고 adv는 기존 최신보다 뒤인 end의 개수만 센다. fundamental-filter.js 30~39행은 각 flow 기간 350~380일만 검사하고 서로 다른 결산 사이 중첩을 검사하지 않으며, 68~75행은 start를 보존하지 않는다.
구체 반례(합성 정적 추론, 미실행): 기존 2021~2025 각 12-31 결산의 정상 자료. 신규 raw에 2025-01-01~2025-12-31의 기존 2025 자료와 겹치는 2025-04-01~2026-03-31 및 2025-07-01~2026-06-30의 FY/10-K flow 행(각각 결산 후, 실행일 전 공시)을 추가하고 기존 2023~2025 행은 동일하게 둔다. 5개 창은 2026-06-30, 2026-03-31, 2025-12-31, 2024-12-31, 2023-12-31이 되어 ins 없음, adv=2, missing=2 연속 꼬리 조건을 통과한다. 오래된 2년치가 사라지며 실제 독립된 연간 기간이 아닌 중첩 행이 다년 수익성/흑자 연수 평가에 포함될 수 있다.
현재 '정상 진행' 시험 자체도 tests/fetch-sec-facts.test.cjs 190,211,236,251행의 2025-10-01~2026-09-30 행이 기존 2025-12-31 결산과 겹치는 사례를 정상으로 취급하고 있다(236행은 중간 삽입 때문에 별도 보류).
요청: 이번 1단위는 보수적인 기간 안전 관문만. 기존 정규화 출력 스키마 변경 없이 raw의 선택된 연간 flow 근거(같은 필드/태그의 실제 start/end 등)를 이용해 기존 최신 이후 신규 결산이 직전 기간과 명백히 중첩하거나 새 결산끼리 중첩하면 reviewNeeded 보류, 기존 파일 바이트/lastSuccess 유지, 이번 성공 집계 제외. 자료 부족으로 정상 연간 진행을 입증 못 하면 보류. 기존 창 내부 삽입 차단은 유지. 정상 비교 fixture는 실제 비중첩 기간과 실행일 이하 공시로 교체하고, 1개/2개 정상 최신 진행, 최신 뒤 중첩 1개/2개, 기존 창 내부 중첩, 짧은 이력의 누락 없는 정상 과거 보충을 합성 run으로 검증. normalize의 전제와 보류 상태/바이트를 단언. 실제 회계연도 변경·53주·단기 결산의 정책을 임의 확정하지 말고 정상 비중첩 기간과 구분하여 불확실한 경우 보류. 이번 수정은 수집 안전 경계에 국한하고 실제 파일·워크플로·GAS·스키마 변경 없음. 관련 시험과 전체 시험 보고. R7 재수정 불필요(현재 범위 수용).

## 통합 보류 조건 및 후속
R2 대체 태그 agree 날짜 미보존 한계 합성 검증, 원격 index의 전체 실패/중단 미게시 및 index v2 소비자·stale/attemptedAt 구분, reviewNeeded 사람 확인 절차, 워크플로 경로 검사 미연결·ref 제한·권한·action SHA 고정, 보호 목록 최신화와 기존 실패 2건+CR-C2 DOM 실패 재검증 유지. 전체 실패 0 및 비밀값 검사 0 전 운영 승인 요청 금지. verification unverified 유지. 실제 회계기간/SEC 응답 미검증. 별도 사용자 승인 요청 없음.
NVDA 사용자 wait 및 합의 발행 비활성 유지, 아침 별도 예약 중복 없음. AI 자동매매 설계 기종료 기록 및 400종목 기존 작업 중복 금지. fin-wire 선행 CR/최종 통합 우선, fx-alpha → price-verify → risk-guard → bench-reason → valuation-v1 대기. cycle-pattern/Aladdin/Gemini 추가 과제는 선행 미처리로 신규 ORDER 미작성. main 병합·운영 배포·GAS 변경·실제 키/API 사용·비용·클라우드 생성·투자기록/백업·주문 금지.
