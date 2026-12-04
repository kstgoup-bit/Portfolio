STATUS: READY_FOR_REVIEW
ORDER-ID: SOONTAE-FIN-PRICE-CONNECT-20261202 ② 표시 전용 + GPT-REVIEW-price-verify-20261204-2217 3항
BASE: 489ddd9bd620ef9ae8706c40984549ad7c114ac7 (89b591b에 최신 main 7175b80 병합, 문서만·충돌 0)
HEAD: 805fa5e58fcc47e2648c8853fb69abfc695c7a6b
BRANCH: work/claude-price-verify-20261203
REVIEW-SCOPE: git diff 489ddd9 805fa5e58fcc47e2648c8853fb69abfc695c7a6b — has/price-verify-line.js(신규), tests/price-verify-line.test.cjs(신규), tests/lib/live-data-pins.json(1줄). 앱 HTML·fin-panel·review-cards·관문·GAS·reviews 무변경, 앱 미연결.
UPDATED: 2026-12-04 23시대 KST (순태씨 대화 중 진행)

## 23시대 단위 — 시세 대조 결과 표시 전용 한 줄: 설계·합성 시험(805fa5e)
### 설계
- 새 순수 모듈 `HASPriceVerifyLine.line(trust, r, approved)` → `{kind, tone, text, detail, note}`(동결). 입력은 price-verify-us의 `trustOf(t)`, `resultOf(t).r`, `adjustmentApproved()`뿐. DOM·저장소·네트워크 없음. 관문 판정·카드 판단·해제를 바꾸지 않는다.
- 문구표(모두 '시세 대조:'로 시작, 60자 이하, 미국 거래일 기준일 표기):

| kind | 조건 | 본문 | 색 |
|---|---|---|---|
| none | trust 없음(조회 전·24시간 지남) | 아직 안 함(또는 24시간 지남) · 판단에 쓰지 않음 | 회색 |
| match-unapproved | 숫자 같음·조정 기준 미승인(지금 현실) | 두 출처 종가 같음 (미국 날짜 종가) · 검증 완료 아님 + '조정 기준(원 종가 여부) 미확인' | 회색 |
| cache | 저장값 복원 | 이전 조회 기록(다시 연 뒤 복원) · 검증 아님 + '다시 조회해야 합니다' | 회색 |
| stale | 출처 지연·오래됨 | 출처 자료가 늦거나 오래됨 · 보류 + 원인(최근 거래일 서로 다름/오래됨) | 회색 |
| mismatch | 최근 종가 다름 | 두 출처 최근 종가가 다름 · 보류 + 진단(0.5% 이내/넘는 차이 — 조금이라도 다르면 보류) | 회색 |
| partial / short / failed / unknown | 과거 일부 불일치·공통 거래일 부족·조회 실패·형식 불명 | 각각 구체 사유 · 보류/판단에 쓰지 않음 | 회색 |
| demoted | 검증 주장은 있으나 승인·원결과·값·기준일 중 하나라도 안 맞음(위조·오래된 주장) | 검증 표시를 확인할 수 없음 · 미검증으로 봄 | 회색 |
| verified | (미래) 조정 기준 승인 `approved === true` + status ok + 원결과 match·같은 기준일·두 값 === | 시세 교차 확인됨 · 두 출처 종가 일치 (미국 날짜 종가) | 초록 테두리·진한 글자 |

- 공통 안내(note): '시세 대조는 표시용이며 매수·매도 신호가 아닙니다.' 본문·설명에 매수/매도/추격 낱말 없음(시험 고정).
- 색: 미검증은 모두 회색 중립(#333333 글자, #f3f4f6 바탕, #9e9e9e 테두리). 확정 색은 검증 완료일 때만(#1a1a1a 글자, #eef7ee 바탕, #2e7d32 테두리). 둘 다 대비 4.5 이상·#333 이상 진하게(시험).
- 연결안(다음 단위, 지피 검토 후 · 이번에 안 함): fin-panel 매수 쪽 카드의 '판단 보류 유지 — 남은 조건' 줄 바로 위에 한 줄(글자 14px·설명 13px) 추가. 조회는 사용자가 버튼을 누를 때만(자동 조회 끔 유지), 결과가 없으면 none 줄만. 관문 입력 price는 계속 null(=price-missing → '시세 독립 대조 미연결') — 표시 줄이 '같음'이어도 보류 사유는 그대로 남아 서로 모순되지 않게 '검증 완료 아님'을 문구에 박음. 국내(KR) 카드는 미국 전용 모듈이라 표시하지 않음.
### 시험
- tests/price-verify-line.test.cjs 9건: 실제 compare→toTrust 경로(일치·근소/큰 불일치·source-lag·partial), 저장값 복원(cache-unverified), 위조 주장 9종 강등과 (가정) 승인+원결과 일치만 verified, 형식 불량·getter 예외 무오류, 색 대비, 앱 미연결·DOM/저장소/네트워크 미사용. 변이(검증 완료 조건 제거, 미검증 색을 확정 색으로) 각각 실패 확인.
- 전체 2831 중 pass 2829·fail 0·skip 2. scan-secrets findings 0. 화면 미연결 → 브라우저 확인 해당 없음(연결 단위에서 360/390/430 확인 예정).
### 미검증·승인 아님
- 실제 Yahoo·KIS 응답에서의 문구 분포(실제 호출 전). 조회 버튼 실제 호출·자동 조회·fin-panel 연결·trust 등록·GAS MODP·main 병합 모두 승인 아님.
- 순태씨 결정 필요: 없음(지피 검토 대기). 다음: 지피 검토 → 연결 단위(표시만) / GPT-ORDER-20261204-2217 판단 표현 설계 문서.

## 20시 정각 단위 — 지피 CR-PV-3 관문 단위(09aed6e)
- 관문 자체 조정 기준 허용 목록: `ADJ_ALLOWED=['raw-close']`(동결·내보냄). 목록 밖이면 양쪽 근거가 **같은 미승인 기준이어도** `price-adjustment-unapproved`. (검증기 trust 검사 뒤 순서 — 기본 trust에선 여전히 price-verifier-untrusted가 먼저.)
- 확정 거래일: 주말(토·일) marketDate는 `price-date-not-trading-day`. **공휴일·양쪽 공급자 공동 지연은 관문이 알 수 없음** — 거래소 달력 대조는 생성자 책임(미구현·미검증)으로 주석 명시.
- 장 마감 전 수신: 근거 collectedAt·검증 시각 verifiedAt이 그 거래일 장 마감 이전이면 `price-collected-before-close`. 기준(UTC, 보수적): KR 07:00Z(15:30 KST 종가 + 여유), US 21:00Z(EST 16:00 ET — EDT 20:00Z보다 늦어 두 계절 안전). 미래 시각은 기존대로 verifiedAt ≤ now·collectedAt ≤ verifiedAt.
- 외부 status 위조·캐시 진단 출처: price·evidence에 `status·verification·trust·diag·numericMatch·cached·fromCache·verified` 칸이 있으면 `price-self-claim`(값과 무관). 관문은 원값만 재계산. toGateInput 출력엔 이 칸이 없음을 시험으로 고정.
- 상품 식별·원본 증거: price.exchange(시장별 허용: KR krx / US nasdaq·nyse·nyse-american·nyse-arca·cboe-bzx), 근거별 exchange 동일 + rawSha256(64자리 소문자) 필수, 없으면 `price-evidence-unbound`. toGateInput은 원본 해시·거래소를 만들지 못하므로 raw-close를 가정해도 보류(시험 고정). ISIN 등 상품 ID 공식 매핑·원본에서 해시 재계산은 생성자 책임(미구현).
- ISO 날짜 정규화: 관문 day()/iso()는 이미 달력 검사. price-verify-us `isoZ`는 V8 Date.parse가 2026-02-30·24:00을 통과시켜 → 시(00~23)·달력 검사로 교체.
- 주석 정정(지피 지적): '정규화 후 완전히 같음' → '원값 ===', '수신 시각을 대조 시각으로 둔다' 낡은 줄 삭제, 관문 v3 경계 주석에 CR-PV-3 항목 반영.
- fin-panel 보류 문구 한국어 5개 추가(모든 보류 코드 한국어 시험 통과용; 기본 trust에선 화면에 나타나지 않음 → 화면 변화 없음, 브라우저 확인 생략).
- 시험: review-fin-gate +5(조정 허용 목록·주말·마감 전/직후/미래·자기 주장 16종·거래소/해시), price-verify-gate +2·수정 1, 기존 합성 fixture에 exchange·rawSha256·미국 마감 후 시각 추가. 변이(관문·모듈을 이전 코드로 되돌림) 시 9건 실패 확인. 전체 2822 중 pass 2820·fail 0·skip 2. scan-secrets findings 0.
- 미검증: 실제 공급자 응답, KR 종가 확정 시각의 예외(시간외 단일가·지연 공시), 미국 조기 폐장일(13:00 ET) — 조기 폐장은 21:00Z 기준이 더 늦으므로 보류 쪽으로만 오차.
- 승인 아님: trust 등록·실제 호출·앱 연결·운영 반영·GAS MODP 변경.
- 순태씨 결정 필요: 없음(지피 재검토 대기).

## 17시 정각 단위 — 지피 CR-PV-1·2 반영(e5bce70)
- CR-PV-1 숫자 일치 ≠ 검증 완료: toTrust는 match여도 adjustmentApproved()가 false(지금)면 `{verification:'unverified', status:'adjustment-unapproved', marketDate, numericMatch:true}`. independent-verified는 허용 목록 승인 뒤에만.
  - 저장 복원(hydrate): 캐시의 자기 주장으로 검증 완료를 복원하지 않음 — 기존 v1 캐시의 independent-verified·numericMatch는 `cache-unverified`(미검증)로 강등. numericMatch 주장은 r.status match·기준일 일치일 때만 받고 아니면 항목 버림.
  - trustOf 마지막 방어: independent-verified가 남아 있어도 승인 전이면 강등. 시험으로 toTrust·verify·trustOf·resultOf 어디에도 independent-verified 없음 고정.
- CR-PV-2 정규화: 소수 4자리 반올림 삭제, 원값 `===`만 일치. 0.00010 vs 0.00014(warn)·1.00005 vs 1.0001(반올림 경계)·소수 6자리 꼬리 모두 보류. JSON 123.4500=123.45(표현만 다름)는 일치.
  - toGateInput(r, ticker, verifiedAt, collectedAt): status 문자열만 믿지 않고 r.latest.yahoo === r.latest.kis, r.ticker === ticker(compare 결과에 ticker 추가) 재확인. 공급자별 수신 시각 collectedAt {yahoo, kis}(ISO UTC, 기준일 이후·대조 시각 이전)이 없으면 null — 대조 시각으로 대신 채우지 않음.
  - verify()가 응답 받은 시각을 resultOf(t).collectedAt에 기록(저장 안 함 → 복원값은 승격 불가). 합성 수신 시각은 시험 파일에서만.
- 시험: us 20→23건, gate 6→7건. 새/수정 시험은 옛 코드(cbd4449)에서 8건 실패 확인. 전체 2804 중 pass 2802·fail 0·skip 2. scan-secrets findings 0. 화면 변경 없음 → 브라우저 확인 해당 없음.
- CR-PV-3(관문 자체 raw-close 허용 목록·미승인 기준 거부 시험, 거래소/상품 ID·원본 해시·확정 거래일)은 지피 지적대로 다음 독립 관문 단위. trust 등록 없음.
- 미검증: Yahoo·KIS 실제 응답 정밀도·조정 여부(실제 호출 전). 승인 안 된 것: 조회 버튼 실제 호출·자동 조회 활성화, GAS MODP 변경, 운영 연결, main 병합.
- 순태씨 결정 필요: 없음(지피 재검토 대기).

## (이전) 12-03 22시 정각 추가 단위 — 순태씨 결정 반영(c900117)
- compare: 두 출처 값을 소수 4자리로 정규화한 뒤 **완전히 같을 때만** 그 날짜를 일치(match)로 본다. 0.5%는 통과 조건이 아니라 진단(diag)으로만: exact '일치' / near '근소 불일치 — 보류(0.5% 이내)' / warn '불일치 경고 — 보류(0.5% 초과)'. 결과에 diag(최근 날짜) 추가, DIAG_LABEL 내보냄.
  - 따라서 최근 날짜가 0.4%만 달라도 status 'mismatch'(미검증) → toGateInput null(미연결). 과거 날짜 1센트 차이도 'partial'(미검증).
- 조정 기준 허용 목록 ADJ_ALLOWED = ['raw-close'](동결), adjustmentApproved() — 지금 두 출처(Yahoo 종가 조정 여부 미확인, KIS MODP=1)는 false. 관문에서는 여전히 price-evidence-mismatch/untrusted로 보류(실패 폐쇄 그대로).
- 머리 주석의 '허용 차이 0.5%' 문구를 결정에 맞게 고침.
- 시험: price-verify-us 18→20건(0.4% 근소 불일치 보류·1센트 부분 불일치·정규화 경계·허용 목록), gate 시험의 '(가정) 근소 차이' 사례는 모듈이 이미 null을 내므로 일치 결과의 KIS 종가를 0.4% 바꿔 관문 단독 동작 확인으로 수정. 변이: match를 'warn 아니면 일치'로 되돌리면 3건 실패, 정규화 제거 시 1건 실패.
- 전체 2801 중 pass 2799·fail 0·skip 2. scan-secrets findings 0. 화면 변경 없음.
- 미검증: Yahoo chart v8 종가가 소수 몇 자리까지 오는지·배당/분할 조정 여부, KIS 해외 일봉 응답 정밀도(실제 호출 전). 정규화 자릿수(4자리)는 클로 판단 — 지피 검토 대상.
- 남은 일: 관문(has/review-fin-gate.js)에 adjustment 'raw-close' 허용 목록 검사 추가 여부(지금은 trust 미등록으로 보류되어 동작 동일 — 지피 의견 요청), KIS MODP=0 전환(GAS 실제 변경은 순태씨 별도 승인), ② fin-panel 시세 줄 표시 전용 연결(지피 검토 뒤).

## (이전) 16시 정각 단위 — 2eaf371
## 한 일
- 11-26 `work/claude-price-verify-20261126`(fin-wire 6415e1e 위, main 107커밋 뒤처짐)의 모듈 has/price-verify-us.js를 최신 main(c4b132c)에 이식. 대조 규칙(같은 날짜, 최근 공통 20일, 0.5%, 뉴욕 16:30 확정, stale/short)·하루 1회 자동 조회·저장 복원 코드는 그대로.
- **앱에는 아직 연결하지 않음.** 11-26 판의 fin-panel·review-cards 연결 코드는 main의 fin-panel(CR-FIN-R1~R3 자리·views 구조)과 관문 계약 v2가 바뀌어 그대로 옮길 수 없음 → 다음 단위.
- 새 `toGateInput(r, ticker, verifiedAt)`: 'match'만 관문 계약 v2 price 모양(두 공급자 evidence·실제 종가·synthetic:false·verifier has-price-verify-us v1)으로, 나머지·형식 오류는 null.
- 정직한 변환이라 **해제 근거가 생기지 않음(실패 폐쇄)**: 기본 trust → price-verifier-untrusted / 검증기·공급자를 넣은 합성 trust → 조정 기준 차이(Yahoo 종가 조정 여부 미확인 vs KIS MODP=1)로 price-evidence-mismatch / (가정) 조정 기준이 같아도 0.5% 안 차이 → price-conflict-tolerance-undefined, 완전히 같은 값만 시세 조건 통과.
- addedRuntimeFiles에 새 파일 해시 등록(보호 목록 시험 719·1401 요구).

## 시험
- 새 tests/price-verify-gate.test.cjs 6건 + 기존 price-verify-us 18건 통과. 변이(KIS 조정 기준을 Yahoo와 같게) 시 1건 실패 확인.
- 전체 2799 중 pass 2797·fail 0·skip 2. scan-secrets findings 0.
- 화면 변경 없음 → 브라우저 확인 해당 없음.

## 미검증
- 실제 Yahoo·KIS(has-kis-overseas.gs) 호출·응답 모양, Yahoo 종가의 배당·분할 조정 여부, 공급자별 수신 시각(collectedAt을 대조 시각으로 둠).

## 지피·순태씨 결정 필요(다음 단위 전)
1. 시세 조정 기준 허용 목록(예: raw-close 하나) — 지금 두 출처 기준이 달라 영구 보류.
2. 출처 간 허용 오차(11-26 모듈 0.5% vs 관문 '값이 다르면 보류') — 관문 쪽을 바꿀지, 0.5%를 근거로 독립 검증기가 하나의 대표값을 내게 할지.
3. 다음 단위(②): fin-panel에 시세 결과 줄·버튼 연결(표시만, 관문 price는 계속 실패 폐쇄) 진행 여부 — 지피 검토 후.
