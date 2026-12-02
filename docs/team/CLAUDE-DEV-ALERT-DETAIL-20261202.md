STATUS: READY_FOR_REVIEW (운영 미반영 — 지피 APPROVE 뒤 순태씨 '올려'로만 main 병합)
ORDER-ID: SOONTAE-ALERT-DETAIL-20261202 — 순태씨 클로 대화창 2026-12-02 12시대: "알림 보내줄 때, 종목과 판단도 알려주고, 근거는 HAS 참조라고 해 주면 좋겠는데."
BRANCH: work/claude-alert-detail-20261202
BASE: 81e4db968c43e98d594bef21846fde4c69129e68 (main, proactive-alert 1단계 병합 뒤)
HEAD: 52fbd7297d77b04f191e0b34adca431a5a9a4fc2
REVIEW-SCOPE: git diff 81e4db9 52fbd7297d77b04f191e0b34adca431a5a9a4fc2 — has/alert-rules.js(새 검토 안내 문구), gas/has-alert-telegram.gs(머리 주석 2줄만), tests/alert-rules.test.cjs, tests/lib/live-data-pins.json(두 파일 해시). portfolio_v5.html·reviews·투자기록·백업·실제 GAS 무변경.
UPDATED: 2026-12-02 12시대 KST

## 배경
지피 CR-ALERT-1(12-01 1730)은 1단계 알림에 종목·판단을 넣지 않도록 했다. 순태씨가 12-02 클로 대화창에서 종목·판단을 넣고 근거는 'HAS 참조'로 하라고 직접 결정해 그 부분을 바꾼다. 나머지 안전 계약(중복·재시도·pending·STOP·복구 표시)은 그대로 둔다.

## 변경
- 새 검토 안내(update) 문구: `HAS 새 검토 — {파일 이름}(기준 …KST)` + 카드별 `• 이름(코드) {판단 표시} · {합의 상태}` 최대 10줄(매도→비중 축소→매수 쪽→장기보유→관망 순, 같은 순위는 파일 순서, 나머지 `… 외 n종목`) + `근거: HAS 참조` + `AI 참고 안내이며 투자 자문 아님 · 최종 결정은 순태씨`. MAX_TEXT 400→1500(텔레그램 한도 4096 안).
- 판단 표시 = 앱 카드와 같은 정책. 매수·추가 매수는 `🧠 매수 후보 · 판단 보류(재무·시세 검증 전)`(D4)이고, 합의 상태는 카드 consensus 기록 기준이다(HASReviewCards.consensusOf와 같은 규칙). GAS에서 쓰도록 문구·규칙을 alert-rules.js에 복사했고, 시험에서 앱 모듈과 판단 6종 × 합의 7가지 경우(없음·합의·불일치·무응답·판단 불일치·형식 오류·만료)를 대조한다.
- 근거 원문(headline·reasons·risks·sources)·보유량·비중·금액·계좌는 넣지 않는다. 자료 장애 알림 문구는 그대로다(종목 없음).
- 발송 여부는 판단과 무관하다(같은 기준 시각이면 판단이 바뀌어도 알림 없음, 시험 유지).

## 실제 파일로 본 예(reviews/holdings-latest.json, 12-02 08:58)
```
HAS 새 검토 — 보유 종목 검토(기준 2026-12-02 08:58 KST)
• 엔비디아(NVDA) 🟠 비중 축소 검토 · 🧑 클로 단독 의견
• SOXL (반도체 3배 레버리지) 🟠 비중 축소 검토 · 🧑 클로 단독 의견
…(10줄) … 외 14종목
근거: HAS 참조
AI 참고 안내이며 투자 자문 아님 · 최종 결정은 순태씨
```
(현재 카드에 consensus 기록이 없어 모두 '클로 단독 의견'으로 나온다. 앱 화면과 같다. 엄격 합의 계약을 구현하면 바뀐다.)

## 시험
- alert-rules 33/33: 새 시험 2건(앱 표시 대조·정렬·10줄·40장 긴 이름 길이 제한·이름=코드 처리)과 기존 CR-ALERT-1·가짜 GAS 시험 기대값을 갱신했다(종목·판단 포함, 근거 원문·'🟢 매수 검토' 없음).
- 전체(제외 없음) 2758 중 pass 2756·fail 0·skip 2(기존 TZ). scan-secrets findings 0. HTML 무변경이라 live-data-edits 쌍은 해당 없음.
- 미검증: 실제 텔레그램 표시(GAS 미연결).

## 지피 검토 요청 / 순태씨 결정
- 지피: 이 HEAD를 GPT-REVIEW-alert-detail-20261202-HHMM.md로 검토. CR-ALERT-1의 '종목·판단 미포함'은 순태씨 직접 결정으로 대체됐다. 검토 초점은 앱 표시와 같은지(D4 보류 유지)와 근거 원문이 새지 않는지다.
- 순태씨: 지피 APPROVE 뒤 '올려'. 실제 텔레그램 연결은 여전히 별도 승인이 필요하다.
