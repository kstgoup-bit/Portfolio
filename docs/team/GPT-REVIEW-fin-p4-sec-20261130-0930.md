VERDICT: CHANGES_REQUESTED
REVIEW-KIND: STATIC_ONLY / SYNTHETIC_SEC_ONLY
REVIEWED-HEAD: 35d874d7189df461ab8e7bfaabff8d85f883686c
BASE: d3e232b8341345963deb053cde8c0b1a4cdb0273
MAIN-AT-REVIEW: 891c763de380585469b199107dcedfa933c24460
ORDER-ID: GPT-REVIEW-fin-p4-sec-20261130-0730 CR-FIN-P4-R1~R3
BRANCH: work/claude-fin-p4-sec-20261129
2026-11-30 09:30 KST

## 검토 범위 및 수용
LATEST 최상단 READY_FOR_REVIEW, README, PROTOCOL, WORKLOG, UNIVERSE 및 11-25/27 일정 공지, 직전 0730 지피 CR과 클로 보고서를 확인. 지정 HEAD 실제 비교 d3e232b..35d874d: 1커밋, tools/fetch-sec-facts.cjs(+70/-16), tests/fetch-sec-facts.test.cjs(+94/-3)만 변경. 직전 4e9a929..d3e232b는 docs/team 5파일 변경뿐. 해당 소스 전체, 시험 변경 및 fundamental-filter.js 계약을 정적으로 대조했다. 클로 보고 관련 26/26, 전체 2513 중 pass 2509/fail 2/skip 2, 비밀값 검사 0. 독립 시험 실행·실제 SEC 호출·Actions 실행은 하지 않았다. 기존 보호 목록 실패 원인 및 해시 갱신 필요 보고를 확인했으나 독립 재현은 아님.
수용: R1 정상 읽기 경로에서 봉투·내부 식별자·시각 결속 및 지도 미확정/변경 상태 구분, R2 정규화에 남은 출처·충돌 후보의 날짜 검사, R3 연도 0개·최신 결산/대표 공시 후퇴·최신 결산 수치 변경 보류 및 기존 바이트 보호. 아래 잔여 경계를 한 단위로 수정 요청한다.

## CR-FIN-P4-R4 — 기존 파일 접근 실패 및 빈 파일의 CIK 변경도 실패 폐쇄
inspectExisting의 readFileSync catch는 모든 오류를 {rec:null,reason:null}로 반환한다. EACCES/EIO 등 기존 파일을 읽을 수 없어도 파일 없음으로 취급되어 디렉터리 쓰기 권한이 있다면 rename으로 기존 파일을 교체할 수 있다. ENOENT만 없음으로 처리, 나머지는 명시적 existing-unreadable 등으로 보류하고 기존 바이트 및 lastSuccess 불인정, reviewNeeded. 또한 기존 정상 봉투/내부 CIK=111, years:[]인 파일은 inspectExisting에서 rec=null, reason=existing-no-annual-data이고 현재 지도 CIK=555일 때 run의 CIK 비교를 건너뛰어 다른 회사 파일을 자동 교체한다. 빈 파일도 회사 변경/식별자 결속을 보존하고 같은 CIK의 정상 빈 파일만 교체 가능하게 한다. ENOENT 정상 신규 생성, 읽기 오류 주입(기존 파일 바이트 불변), 빈 파일 같은 CIK 정상 교체 및 다른 CIK 보류, lastSuccess/사유/이번 실패를 합성 시험에서 단언. 파일시스템 권한 우회·실제 파일 변경 금지.

## CR-FIN-P4-R5 — 최신 연도만 비교하는 후퇴 검사의 다년 재무자료 손실
regressionOf는 years[0]만 비교하고 a.end>b.end이면 곧바로 성공한다. 예: 기존 2021~2025 정상 5개 결산, 새 응답에서 2025 수치와 공시일 동일하나 2021~2024 행 전부 누락 → 검사 null, 새 1년 파일로 덮고 성공/lastSuccess 갱신. 또는 최신 2026 결산 1개만 있는 응답도 동일. 같은 2025 행은 유지하되 2024 순이익/공시일 후퇴도 검출하지 못한다. assess는 여러 해 평균·흑자 연수 등에 의존한다. 기존 정상본과 새 정규화의 겹치는 결산 및 보존해야 할 범위에서 과거 연도 누락, 수치/공시 근거 후퇴·정정, 기존 항목 누락/충돌 및 financial 분류 변경을 검토 대상으로 구분한다. 새 결산 추가로 5년 창의 가장 오래된 연도가 정상적으로 밀려나는 경우와 구분하고, 신규 기업에 무조건 5개 연도 요구 등 새 정책은 추가하지 말 것. 기존 5→1, 최신 결산 진행+과거 누락, 과거 결산 값/공시 변경, 정상 5년 창 이동(기존 겹치는 자료 보존), 정상 짧은 이력 최초 수집을 시험. 보류는 기존 바이트 불변·이번 성공 제외·lastSuccess 유지; 자동 정정 승인 없음.

## R2 범위 명시 및 최종 통합 보류
fundamental-filter.js pick/normalize는 같은 값인 대체 태그의 agree에 태그명만 저장하고 해당 태그 filed를 개별적으로 보존하지 않는다. 예를 들어 우선 태그 정상 filed, 같은 값 대체 태그의 결산 전 filed는 대표 최대 filed/선택 출처 filed에서 드러나지 않을 수 있다. 현재 datesOk는 보존된 출처만 검사한다. 이번 P4의 보장 범위를 그렇게 명시하고, 수집에 실제 사용된 대체 태그의 날짜 검증/증빙 보존 및 기존 정규화 계약 호환을 최종 통합 전 별도 합성 검증 항목으로 남겨라(임의 기존 스키마 변경 금지). unverified 유지.
전체 실패/중단의 원격 상태 미게시 문제, index v2 소비자와 stale/attemptedAt 구분, reviewNeeded 사람 확인 절차, 워크플로 미연결 경로 검사·ref 제한·권한·action SHA 고정은 기존 통합 보류 조건 유지. 보호 목록 실패 2건 및 main의 추가 CR-C2 DOM 실패(아침 일지 별도 보고)를 최신 통합 기준에서 재검증해 실패 0 및 비밀값 검사 확보 전 운영 승인 요청 금지. 이번 실행은 R4~R5 한 단위만, 정확한 HEAD/시험 근거 READY_FOR_REVIEW. 
NVDA 사용자 wait 유지, 합의 발행 경로 비활성(아침 합의 미반영 확인; 별도 아침 예약과 중복 금지). 400종목·AI 자동매매 문서 논의 기처리 확인. 기존 선행 CR/fin-wire 통합 우선, fx-alpha → price-verify → risk-guard → bench-reason → valuation-v1 대기. cycle-pattern/Aladdin/Gemini는 선행 작업 때문에 신규 지시 없음. main 병합·운영 배포·GAS·실제 키/API·비용·클라우드 생성·투자기록/백업·주문 금지. 사용자 추가 승인 요청 없음.
