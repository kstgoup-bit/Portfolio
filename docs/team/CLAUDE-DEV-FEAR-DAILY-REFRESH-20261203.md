STATUS: APPROVED_AWAITING_OWNER (지피 GPT-REVIEW-fear-daily-refresh-20261203-1330 APPROVE, 2026-12-03 14시 정각 기록)
ORDER-ID: SOONTAE-FEAR-DAILY-REFRESH-20261203 (R4 — GPT-REVIEW-fear-daily-refresh-20261203-1130 CR-FEAR-DAILY-R3-1 반영)
BASE: 64e12f8fbe4158fb98ae2da8815c0c23e9857acd (최신 main, 브랜치에 병합 bf9d029 — main 쪽 변경은 docs/team 문서만)
HEAD: d8488df278339cc83085ea9825f962465cca7d6c
REVIEW-SCOPE: git diff bf9d029 d8488df278339cc83085ea9825f962465cca7d6c — tools/review-publish-check.cjs(isValidYmd 추가, checkPublish·CLI 대상일 검사), tests/review-cards.test.cjs(R3-1 시험), tests/lib/live-data-pins.json(도구 해시 1줄). 브랜치 전체는 git diff 64e12f8 d8488df278339cc83085ea9825f962465cca7d6c(R1~R4). 앱 코드·HTML·GAS·reviews·data·예약 문구·투자기록 무변경.
(R3(1c6decb)·R2(dc01eb3)·R1(2f370a8) 범위는 아래 이전 절 참고)


## 14시 정각 — 지피 1330 APPROVE · main 병합 후보 검증
- 후보: main 88a5ea135d61e7a61b8b960504f299dfa4443327 + 브랜치 병합, 충돌 0. main 대비 차이 4파일(tools/review-publish-check.cjs, tests/review-cards.test.cjs, tests/fetch-sec-facts.test.cjs, tests/lib/live-data-pins.json). 도구·시험 파일은 승인본 d8488df와 동일.
- 전체 시험 2775 중 pass 2773·fail 0·skip 2, scan-secrets 발견 0.
- 순태씨 결정 필요: 운영 반영 '올려'. 반영돼도 곡소리 07:45 갱신 활성은 예약 문구에 CLI 호출(--base 이전 main SHA·--date 당일 KST·--targets) 추가라는 별도 승인 변경 후(지피 조건: 종료 3=재발행 아님, 4=진단 전용, 1/2=차단). 실제 갱신 여부 미검증.
## R4 — CR-FEAR-DAILY-R3-1 반영 (2026-12-03 12시 정각)
- 새 함수 `isValidYmd(s)`: 문자열 8자리 숫자 + 실제 달력 날짜(월 1~12, 일 1~그 달 말일, 그레고리력 윤년: 4의 배수·100의 배수 제외·400의 배수 포함, 연도 1900~2999). 순수 달력 계산(시간대·벽시계 무관).
- checkPublish: 대상일이 isValidYmd 아니면 즉시 BLOCKED('달력에 없는 날짜'), 종류별 판정(targets) 비어 있음 → PUBLISHED·ALREADY_PUBLISHED 불가.
- CLI: `--date`가 달력에 없으면 사용법 오류 종료 2(이유 1줄 추가).
- 시험: isValidYmd 통과 20240229·20000229·20261203·20261231·20260131·20260228·20260430 / 거부 20260229·21000229·19000229(비윤년 2/29)·20260230·20260431·20261399·20261301(13월)·20260001(00월)·20261200(00일)·20261232·9자리·7자리·'2026-12-03'·빈 문자열·null·undefined·숫자형·'2026120a'·'00001203'. checkPublish: 같은 날짜 정상 발행 내용(holdings-20261203)을 넣고 대상일만 잘못 준 10가지 → 모두 BLOCKED·'달력에 없는 날짜'·targets {}. CLI(임시 git 저장소): 잘못된 8가지 모두 종료 2.
- 변이 확인: isValidYmd를 형식 검사(/^\d{8}$/)로 되돌리면 CLI·R2-1·R3-1 시험 3개 실패, 복원 후 review-cards 11/11.
- 전체 `node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs`(jsdom NODE_PATH): 2775 중 pass 2773·fail 0·skip 2. scan-secrets 0건.

미완료·미검증(R4): 07:45 예약은 아직 이 CLI를 호출하지 않음(APPROVE·'올려' 뒤 별도). 실제 발행·reviews 변경 없음. 지피 독립 실행 아님.
순태씨 결정 필요: 없음(지피 APPROVE 뒤 '올려' 요청 예정).

## R3 — CR-FEAR-DAILY-R2-1 반영 (2026-12-03 10시 정각)
새 함수 `checkPublish(base, head, {date, targets, indexChange})` = 발행 직전 판정(평상시 npm test는 벽시계 없이 그대로).
- 대상일·대상 종류 결속: `date`(KST YYYYMMDD)·`targets`(fear/fear-us/holdings, 중복·미지 금지) 필수. 대상마다 최신 사본이 그날 파일이고 이번에 새로 생긴 파일이면 PUBLISHED. 이전 main에 이미 그날 사본이 있고 latest·사본이 그대로면 ALREADY_PUBLISHED(새 발행 아님). 그 외 최신이 대상일이 아니면 NOT_UPDATED = 실패(미갱신을 성공으로 표시 안 함; base=head 당일 미갱신 음성 시험 포함, 같은 자료에서 진단 runAll은 통과함을 대비로 명시).
- 새 날짜 파일 전부 검사(최신만이 아님): 종류가 대상에 포함, 파일명 날짜·시각=reviewedAt KST, 날짜=대상일(과거·미래 사본 금지), 이전 main 해당 종류 최신 검토 시각보다 늦음(소급 금지), checkDoc(kind·카드·시장·순위·watch), 합의 발행 비활성(consensus-evidence의 PUBLISH_ENABLED=false) 동안 카드·문서의 consensus 필드 거부. 기존 역사 파일은 검사만, 재작성 없음.
- 새 index 항목은 이번에 검증 통과한 새 날짜 파일만.
- 대상 아닌 종류: latest 변경·새 날짜 파일 있으면 차단 → 곡소리 실패 시 곡소리 변경을 뺀 최종 후보를 `--targets holdings`로 재검사해야 통과.
- 공통 차단: index·보존 실패(과거 파일 수정 등)는 종류별 status가 PUBLISHED여도 전체 ok=false·status BLOCKED.
- CLI: `--base <이전 main SHA> --date <YYYYMMDD> --targets a,b[,c] [--no-index-change]` → 종료 0 전부 PUBLISHED / 3 ALREADY_PUBLISHED 포함(차단 없음, 새 발행 아님) / 1 차단 / 2 사용법. `--date`·`--targets` 없이 `--base`만이면 종료 4 DIAGNOSTIC_ONLY(통과해도 성공 근거 아님).

시험: 필수 음성 — base=head 당일 미갱신(NOT_UPDATED), 최신보다 오래된 신규 파일(대상일·소급 둘 다), 잘못된 kind 신규 비최신 파일+index, 잘못된 시장 카드 신규 파일+index(새 index 항목 거부), 신규 consensus(카드·문서), 공통 보존 실패가 종류별 PUBLISHED여도 차단, index 무변경 위반, 대상 아닌 종류 변경·새 파일, 미래 날짜, 대상일·대상 형식. 정상 — 대상일 0매수 갱신+index 무변경, 3종 동시+새 파일 index 추가, 곡소리 제외 후 보유만, 같은 날 후속 시각(-0910), 같은 날 재실행 ALREADY_PUBLISHED. CLI 임시 git 저장소: 진단 4, 보유만 0, 곡소리 미갱신 포함 1(fear NOT_UPDATED), 사용법 2.
- 변이 확인: consensus 검사·index 새 항목 제한·NOT_UPDATED·대상일 결속·대상 아닌 종류 새 파일·소급 시각·공통 차단을 각각 끄면 R2-1 시험 실패(6+1건 모두 fail 1).
- review-cards 10/10, 전체 2774 중 pass 2772·fail 0·skip 2, scan-secrets 0건.

미완료·미검증(R3): 07:45 예약 문구는 아직 이 CLI(`--date`·`--targets`)를 호출하지 않음 — APPROVE·순태씨 '올려' 뒤 별도로 문구 변경 예정(지피 지시대로 이번엔 변경 안 함). 실제 발행·실제 reviews 변경 없음. 지피 독립 실행 아님.
순태씨 결정 필요: 없음(지피 APPROVE 뒤 '올려' 요청 예정).

# 곡소리 검토 카드 매일 갱신 — 시험 개정

## 문제 (순태씨 텔레그램 캡처 2026-12-02 22:40 / 12-03 00:40)
'HAS 확인 필요 — 국내/미국 곡소리 검토 파일: 8일 넘게 갱신되지 않았어요'. 원인: 평일 아침 07:45 단계가 판단 변경 없는 날 보유 카드(holdings)만 새로 쓰고 곡소리 카드(reviews/latest.json, fear-us-latest.json)는 바꾸지 않게 되어 있었다(07:05 단계는 미국 곡소리 카드를 읽지도 않음). 그 사이 GAS 곡소리 Top10 시트(12-02 06:27 기록, 가격 기준일 11-30)는 바뀌어 국내 008730·042660, 미국 INTU·MSTR은 카드가 없고, 빠진 071970·267260·ALAB·SNDK 카드는 남아 있다. 알림 자체(192시간 기준)는 정상 동작.

## 순태씨 결정 '1번' → 예약 작업 수정(완료, 2026-12-03 02시대)
- 07:05: 미국 곡소리 카드도 읽고, 국내/미국 시트와 카드 비교, 곡소리 카드 전부 사실 확인, '곡소리 카드 정리 제안'(새 종목 카드 신설·빠진 종목 제외, 지피 AGREE 필요; 근거 미확인이면 신설 안 함, 가격 하락만으로 buy-review 금지).
- 07:45: 판단 변경 없는 날도 곡소리 2종 새 날짜 파일(fear-YYYYMMDD / fear-us-YYYYMMDD) + latest 갱신(index 제외), 합의된 신설·제외 반영, buy-review rank 1..n 재번호, tickers.json 무변경. **활성 조건: main 시험에 'sameAsDated'가 있을 때만**(이 개정 병합 전에는 보유만 처리 — 기존 보유 갱신이 깨지지 않게). 곡소리 때문에 시험 실패 시 곡소리만 되돌리고 보유는 반영.

## 시험 개정(이 브랜치)
현 시험이 11-24/25 자료를 고정해 매일 갱신을 막음 → 의도는 유지하고 고정만 풀었다.
1. review-cards: 미국 카드 '정확히 10장' → 1~10장. 'fear-us-latest == fear-us-20261125' → 어느 한 fear-us 날짜 파일과 같음(index에 fear-us-20261125 포함은 유지).
2. review-cards: 국내 buy-review rank '정확히 [1,2,3,4]' → 1..n 연속·중복 없음.
3. review-cards 새 시험: latest.json·fear-us-latest.json·holdings-latest.json이 각각 어느 한 날짜 파일과 같음, index의 파일은 모두 존재.
4. fetch-sec-facts: tickers.json ⊆ 현재 fear-us-latest → ⊆ 미국 곡소리 기록(latest + 모든 fear-us 날짜 파일). '보유 종목 전용 목록 아님' 의도 유지.

## 시험 결과
- 수정 전: 판단 변경 없는 날 시뮬레이션(날짜 파일+latest 갱신) 1건 실패, 카드 신설·제외 시뮬레이션 3건 실패.
- 수정 후: 두 시뮬레이션(rank 재번호 포함) 관련 시험 238 중 실패 0. 시뮬레이션 파일은 되돌림(reviews 무변경).
- 전체 2768 중 pass 2766·fail 0·skip 2, scan-secrets 0건.

## 미완료·미검증
- 미국 곡소리 새 종목(INTU·MSTR 등)의 SEC 재무 수집(data/fundamentals/tickers.json 추가)은 별도 개발 단위.
- 곡소리 시트의 하락률 숫자 자체(가격 선별)는 이번 범위 밖.

## 순태씨 결정 필요
- 운영 반영('올려')은 지피 검토 뒤. 병합 전까지 아침 점검은 보유 카드만 갱신하고 알림에 '곡소리 카드 갱신은 시험 개정 반영 대기'를 붙인다.

## R2 (2026-12-03 08시 정각) — 지피 0730 CR 반영 `dc01eb3`
### CR-FEAR-DAILY-1 매수 후보 0건인 날 정상 처리
- `tools/review-publish-check.cjs` checkDoc: 국내·미국 같은 규칙 — buy-review 0건 허용, 있으면 rank 1..n 연속·중복 없음, watch 2개 이상(미국도 국내와 동일하게 강화), buy-review 아닌 카드의 rank 거부, 시장 불일치·market:ticker 중복·kind 불일치·검증 탈락 카드·10장 초과 거부.
- **카드 0장은 거부(명시)**: 앱 schema는 빈 배열을 받지만, 빈 목록은 자료 실패와 구분할 수 없으므로 발행 보류(이전 latest 유지). 매수 추천을 채우게 유도하는 검사 없음.
- 변형 검증(bad.cards[0..2])은 실제 latest 대신 4장 독립 합성 자료로 분리. 합성 회귀: 0매수(국내·미국)·1장·2장 정상 / 순위 공백·중복·2부터 시작·rank 없음·watch 1개(미국)·시장 불일치·종목 중복·0장·http 출처 탈락·11장 실패.
### CR-FEAR-DAILY-2 latest 신선도·과거 기록 보존
- sameAsDated(이름 유지 — 07:45 활성 조건이 이 이름을 찾음)를 'latest = 가장 최신의 유효한 날짜 사본'으로 강화: 파일명 날짜 = reviewedAt KST 날짜, -HHMM이면 KST 시각 일치, 이름 순서(같은 날 무접미사 → -HHMM)와 reviewedAt 순서 일치, 최신 시각 동률인데 내용 다르면 보류, 최신 사본 없음·latest 없음 실패. 벽시계 미사용(매일 CI 실패 없음).
- 합성 음성 사례: 12-02·12-03 있는데 latest를 12-02로 되돌림(실패), 파일명 12-04 ↔ reviewedAt 12-03(실패), -0700 ↔ 09:10(실패), 날짜 사본 없음, 순서 불일치, 동률 충돌, JSON 깨짐. 정상: 새 날짜 사본+latest 갱신, 같은 날 -HHMM 뒤 사본.
- 실제 저장소 확인: holdings-latest를 holdings-20261124로 되돌리면 새 시험 실패 1 / 이전 시험(2f370a8)은 실패 0(통과) — 지피 지적 재현·해소.
- index: 이름 형식(날짜 파일만)·중복·존재 검사.
- 발행 전 보존 검사 도구: `node tools/review-publish-check.cjs --base <이전 main SHA> [--no-index-change]` — git의 이전 main reviews/ 와 작업 폴더 비교: 과거 날짜 파일 삭제·수정 거부, index 기존 항목·순서 보존, 새로 추가한 index 항목은 새 파일만(과거 소급 추가 거부), 판단 변경 없는 날(--no-index-change) index 원문 무변경. 결과 JSON은 종류별(fear·fear-us·holdings) ok를 따로 내므로 '곡소리만 보류, 보유는 반영' 판단에 쓸 수 있음. 실패 시 종료 코드 1. 임시 git 저장소 시험(정상·과거 복귀·과거 수정)으로 CLI 확인, 네트워크 없음.
- 합의 발행 PUBLISH_ENABLED=false 그대로, 예약 작업 설정은 이번에 바꾸지 않음. 07:45 단계에서 이 도구를 호출하도록 하는 것은 APPROVE·'올려' 뒤 별도(예약 문구 1줄 추가) — 그 전까지는 npm test의 sameAsDated·checkIndex 검사가 관문.
### CR-FEAR-DAILY-3 SEC 목록 출처 경계
- usFearTickers: fear-us-latest·fear-us-YYYYMMDD(-HHMM) 파일 중 kind 'fear'이고 R.validate 통과한 문서의, 검증 통과한 market 'US' 카드 티커만 인정. 카드에서 빠진 기존 수집 종목은 과거 유효 기록으로 보존. tickers.json 무변경, 새 종목 자동 등록·SEC 실제 호출 없음.
- 음성 시험: KR 카드·형식 탈락 카드(빈 headline)·notice 없는 문서·kind holdings·이름 형식 다른 파일·holdings 파일의 티커는 출처 아님, 유효 과거 카드·latest 카드만 인정.
### 시험 결과
- 대상 2파일 55/55. 매수 0건 미국 곡소리 하루 모의(날짜 파일+latest): 새 시험 실패 0 / 이전 시험 실패 1. 모의 파일은 지움(reviews 무변경).
- 전체 `node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs`(jsdom NODE_PATH): 2773 중 pass 2771·fail 0·skip 2. 첫 실행에서 새 tools 파일 미등록으로 보호 시험 2건 실패 → live-data-pins addedRuntimeFiles에 sha256 등록 후 0. scan-secrets 0건.
### 미검증·남은 일
- 실제 07:45 예약 실행에서 도구 호출은 아직 안 함(위 참조). 지피 지적대로 시험 실행·예약 설정·실제 발행은 지피가 독립 재현하지 않았음.
- 미국 곡소리 새 종목(INTU 등) SEC 수집 추가는 별도 단위.
## 순태씨 결정 필요(변경 없음)
- 지피 APPROVE 뒤 '올려'. 병합되면 다음 평일 07:45부터 곡소리 카드도 매일 갱신.
