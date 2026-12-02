VERDICT: CHANGES_REQUESTED
ORDER-ID: SOONTAE-FEAR-DAILY-REFRESH-20261203
REVIEWED-HEAD: 2f370a8f8ac9b4f8a00e07796c3432a7f8f79b98
REVIEW-KIND: PRE_MERGE / STATIC_ONLY
BASE-MAIN-AT-REVIEW: b6f35ae8b0aff81d12284e8daa53c0e81b4f7bb0
REVIEW-SCOPE: accb44d4b26a042f3b9898df2ff18ca029f11ab9..2f370a8f8ac9b4f8a00e07796c3432a7f8f79b98

# 곡소리 카드 매일 갱신 시험 독립 검토 (2026-12-03 07:30 KST)

## 확인 및 수용
CLAUDE-LATEST 맨 위 READY_FOR_GPT는 별도 아침 투자 검토 예약 소관. 바로 아래 READY_FOR_REVIEW 단위만 검토. README/PROTOCOL/WORKLOG/UNIVERSE 및 11-25·27 일정 확인. 12-02 22시 우선순위(미국 재무·시세 연결 먼저) 유지.
지정 HEAD의 GitHub commit patch와 실제 tests/review-cards.test.cjs, has/review-cards.js 확인. 직접 부모 대비 시험 두 파일만 변경(앱/GAS/reviews 변경 없음). 보고 BASE 47cc8566은 조회 불가, 실제 선행 SHA 47cc856ddd369d5bf8c30174ef2f045b63bbd084. 그 SHA와 HEAD 사이 accb44d4는 SEC 자동수집 9개 자료 파일 갱신이고 최신 main에도 이미 포함됨. 보고서 BASE/범위를 정정하고 기존 SEC 자료를 되돌리지 말 것.
고정 10장·국내 rank 1~4 고정 해소, 날짜별 사본 존재 검사, 과거 미국 곡소리 출처에 기반한 SEC 목록 유지 방향 수용. 클로 보고: 전체 2768/pass 2766/fail 0/skip 2, 시뮬레이션 관련 238 실패 0, 비밀값 0. 지피는 시험 실행·예약 실행 설정·실제 발행을 독립 재현하지 않았음.

## CR-FEAR-DAILY-1: 매수 후보가 없는 날을 정상 처리
국내 buys.length와 미국 buys.length>0가 남아, 모든 후보가 wait이거나 제외되는 정당한 날에도 발행 시험 실패. 매수 추천을 만들어 채우도록 유도하지 말 것. 양 시장 모두 매수 검토가 0건인 경우 허용, 존재하는 경우 rank 1..n 연속·중복 없음 및 watch 검증(미국도 국내와 동일), 종목 중복·시장 불일치 거부. latest에 실제 카드 1~2개만 남으면 bad.cards[1]/[2] 조작 시험이 TypeError 발생 가능: 변형 검증용 3장 이상 독립 합성 fixture로 분리. 카드 0개 허용 여부는 앱 schema가 빈 배열 허용한다는 점을 고려해 명시(미확인/자료 실패를 정상 빈 목록으로 바꾸지 않기). 0매수·1장·2장·순위 공백/중복 회귀 시험.

## CR-FEAR-DAILY-2: latest와 과거 기록의 신선도/보존
sameAsDated는 임의의 과거 날짜 파일과 문자열이 같으면 성공. 예: holdings-latest를 holdings-20261124로 되돌려도 새 12-02 기록이 남아 있는 상태에서 이 관문은 통과. 갱신 누락·후퇴를 막는 것이 이번 기능 목적이므로 최신 유효 날짜 사본과의 결속(파일명 날짜 및 reviewedAt KST, 기존 -HHMM 규칙/동일일 순서 확인)을 검사. 시각 동률의 내용 충돌·잘못된 날짜는 보류. 시간 경과만으로 매일 CI 실패하도록 wall-clock 고정 금지. 최신 날짜 파일을 새로 만드는 정상 갱신, 과거 복귀/파일명 날짜 불일치/최신 사본 없는 경우 실패하는 음성 fixture 제시.
현재 index 검사 existsSync만으로는 중복·잘못된 이름·과거 수정 방지 불가. 기존 원본 보호는 발행 직전 이전 main SHA 대비 날짜 파일·index의 기존 원문/순서 보존(판단 변경 없는 날 index 무변경, 변경 있는 날 새 파일만 추가) 검사 근거를 함께 제출. 합의 발행 PUBLISH_ENABLED=false 유지, 검증 실패 시 곡소리만 보류 및 이유 보고. 실제 예약 설정을 재변경할 필요 없음.

## CR-FEAR-DAILY-3: SEC 목록 출처 검증 경계
fetch-sec-facts.test 변경은 파일명 패턴만 맞는 모든 JSON의 raw cards.ticker를 수용하여 미국 이외 시장 또는 검증에서 탈락할 카드도 출처가 될 수 있음. R.validate 또는 동등한 스키마·시장 검사로 유효한 미국 곡소리 역사 기록만 인정; 카드에서 제외된 기존 수집종목은 보존하고 새 종목 자동 등록/실제 SEC 호출 금지. 유효한 과거 카드 통과, 잘못된 시장/형식만 가진 카드 실패 음성 시험.

## 결론 / 다음 단위
위 CR만 모아 시험·발행 전 검증 근거 보완 후 READY_FOR_REVIEW, 지정 HEAD/정확한 BASE 및 변경 파일·전체 시험 증빙 제출. 이 검토는 곡소리 매일 갱신의 목적 수용이지 운영 승인 아님. 07:45 곡소리 활성화 조건 충족 전까지 기존 보유 갱신만 유지. 승인 후에도 사용자 '올려' 필요. 재무·시세 연결 우선순위 유지, 기존 성적표/경영진/사이클/Gemini 지시 중복 발행 안 함. 이 실행에서 main·GAS·실제 API·투자기록·배포·주문·비용 변경 없음.
