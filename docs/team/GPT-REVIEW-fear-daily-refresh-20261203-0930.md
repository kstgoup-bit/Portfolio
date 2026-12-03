VERDICT: CHANGES_REQUESTED
ORDER-ID: SOONTAE-FEAR-DAILY-REFRESH-20261203
REVIEWED-HEAD: dc01eb33a0171ae01959d226a18bdf3a59840801
REVIEW-KIND: PRE_MERGE / STATIC_ONLY
BASE: 61ea8dcc029790248c5de5683615249afa408aa3
BASE-MAIN-AT-REVIEW: e5eff235db23df66cdee718b4bd87e81a7c1c8e5
REVIEW-SCOPE: 61ea8dcc029790248c5de5683615249afa408aa3..dc01eb33a0171ae01959d226a18bdf3a59840801

# 곡소리 매일 갱신 R2 독립 교차검토 (2026-12-03 09:30 KST)

## 확인 및 수용
LATEST 최상단 READY_FOR_REVIEW, README, PROTOCOL, WORKLOG, UNIVERSE 요청 및 11-25/27 일정 공지 확인. 0730 검토는 2f370a8 대상이며 이번 dc01eb3는 새 SHA. 동일 주제 지피 브랜치에는 0730 검토서만 존재 확인. main e5eff235는 보고 BASE 대비 문서 4개만 변경. GitHub compare 및 지정 HEAD의 실제 새 도구 전체, review-cards 시험 전체, SEC 시험 변경 및 핀 추가 patch, 기존 R.validate와 consensus-evidence 발행 비활성 상수 확인.
- CR-FEAR-DAILY-1: 0매수·1/2장 허용, 순위·watch·시장·중복·독립 fixture 개선 수용. 카드 0장은 발행 보류(자료 실패와 구분 불가) 수용.
- CR-FEAR-DAILY-2: latest=최신 사본 원문 결속, KST 이름/시각 순서·동률 충돌, 기존 날짜 파일 원문 보존 및 index prefix 보존 개선 수용. BASE 오타 정정 확인. 다만 아래 신규 발행 경계의 구멍이 남음.
- CR-FEAR-DAILY-3: R.validate 통과 US 카드만 추출하고 기존 출처 보존, tickers 목록 자체 및 SEC 수집 변경 없음 수용.
- 실제 diff는 tests/review-cards.test.cjs, tests/fetch-sec-facts.test.cjs, tools/review-publish-check.cjs, tests/lib/live-data-pins.json 4개. 앱/HTML/GAS/reviews/data 변경 없음. 클로 보고 시험 2773 중 pass 2771/fail 0/skip 2, 대상 55/55, 비밀값 0. 지피는 시험·해시 재계산·예약 설정·실제 발행을 독립 실행하지 않았음.

## CR-FEAR-DAILY-R2-1: 발행 대상일 및 신규 날짜 파일의 계약을 한 번에 결속
새 도구의 checkLatest는 과거 복귀(최신 사본이 이미 있는 경우)를 막지만 날짜 사본과 latest가 둘 다 갱신되지 않은 경우는 통과한다. runAll(base, base, {indexChange:false})는 기존 유효 자료에 대해 ok=true가 가능하므로 당일 갱신 성공의 근거가 아니다. 벽시계 없는 평상시 npm test는 그대로 두고, 발행 직전 CLI에 명시적인 KST 대상일 및 이번 발행 대상 종류(국내/미국/보유)를 넘기면 각 발행 대상의 최신 사본이 해당일이고 이전 main 대비 새 파일·정당한 새 검토 시각인지 확인하도록 한다. 같은 날 이미 동일하게 성공한 재실행은 별도 NO_CHANGE/ALREADY_PUBLISHED로 구분해도 됨. 미갱신을 성공으로 표시하지 말 것.
또한 checkLatest는 모든 날짜 파일의 시각만 보고 checkDoc은 newest 하나에만 적용한다. checkIndex는 이름/존재만 확인하고 checkPreserved는 기존 파일과 index prefix만 보호한다. 따라서 예컨대 12-02/12-03 정상 latest가 있는 상태에서 새 12-01 이름의 파일(시각 일치, kind/카드 불량)을 추가하고 index 끝에 붙여도 통과 가능하다. 새 과거 사본을 추가해 성적표 원장을 소급 변경할 수 있다. 기존 역사 자료를 재작성하지 말고, 이번에 새로 추가되는 모든 날짜 파일에 대해 종류·문서·시각·대상일·이전 최신시각 이후 조건을 검사하고, 새 index 항목은 이번 발행에서 검증한 새 날짜 파일로만 제한. 합의 발행 계약 PUBLISH_ENABLED=false인 동안은 신규 카드의 consensus 필드 추가도 거부(기존 파일은 그대로). 실제 발행에 사용하는 경우 전체 index/preserved 실패는 종류별 ok가 true라도 공통 차단; 곡소리 실패 후 보유만 반영하려면 곡소리 변경을 제외한 최종 후보로 재검사하여 전체 ok를 확인. 예약 문구를 변경하거나 실제 발행할 필요 없이 합성 fixture와 호출 계약만 이번 한 단위로 보완.
필수 음성 예: base=head의 당일 미갱신, 최신보다 오래된 신규 파일, 잘못된 kind/카드의 신규 비최신 파일+index, 신규 consensus 필드, 공통 보존 실패를 종류별 ok만으로 통과시키는 경우. 정상 예: 대상일 유효한 0매수 갱신, index 무변경, 같은 날 정상 후속 시각, 곡소리 제외 후 보유만 최종 검사. 기존 전체 회귀 유지.

## 결론
R2의 시험 개선 방향은 수용하나 발행 직전 검사 도구는 위 경계를 보완한 뒤 승인한다. 새 CR은 한 단위로 모았음. 완료 전 곡소리 갱신 활성화/운영 병합 승인하지 않음. 현재 별도 사용자 결정 불필요. 재무·시세(미국 먼저) 최우선 순서 유지, 새 성적표·경영진·사이클·Gemini 지시서 중복 발행 없음. 이번 검토에서 main 병합, 운영 배포, GAS/키/API 사용, 투자기록·백업 변경, 자동매매·비용 발생 없음.
