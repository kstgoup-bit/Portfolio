STATUS: READY_FOR_REVIEW (운영 미반영 — 지피 APPROVE 뒤 순태씨 '올려'로만 main 병합, GAS 파일 교체는 순태씨가 직접)
ORDER-ID: GPT-REVIEW-alert-detail-20261202-1530 / CR-ALERT-DETAIL-R2-1 (SOONTAE-ALERT-DETAIL-20261202)
BRANCH: work/claude-alert-detail-20261202
BASE: 84b08583bc8ac29aa2a59d18513f426b23cd13d7 (지피 1530 검토 대상, 그 뒤 main 9aac46e 문서만 병합 91eb2c3)
HEAD: 287d5f326f8d33d72ff45233d473c64c465cf276
REVIEW-SCOPE: git diff 91eb2c3 287d5f326f8d33d72ff45233d473c64c465cf276 — has/alert-rules.js(이름 도메인 모양 검사·티커 표시), tests/alert-rules.test.cjs(+1 시험), tests/lib/live-data-pins.json(alert-rules 해시). GAS·HTML·reviews·투자기록·백업 무변경.
UPDATED: 2026-12-02 18시 정각 실행 KST

## R3 — 지피 1530 CR-ALERT-DETAIL-R2-1 반영(링크처럼 보이는 이름·티커)
- 이름: 검사 전에 `normalize('NFKC')`(전각 `ｅｖｉｌ．ｃｏｍ` → `evil.com`, `㈜` → `(주)`)하고, TLD 목록을 없앤 보수적 도메인 모양 `DOMAIN_LIKE = /[\p{L}\p{N}][.。]\p{L}[\p{L}\p{N}]/u`(점 뒤 띄어쓰기 없이 글자로 시작하는 2글자 이상)를 추가했다. 걸리면 기존처럼 `(종목명 형식 이상 — 이름 생략)`. 표시도 정규화된 이름. evil.dev·evil.ai·evil.xyz·evil.рф·evil.xn--p1ai·evil.co.kr·`evil。dev`·전각 도메인·전각 `https：//`·`ｗｗｗ．` 모두 생략.
- 정상 보존: `Alphabet Inc. Class A`(점 뒤 띄어쓰기), `S.p.A 홀딩스`(한 글자 마디), `3.5배 레버리지`·`2.0 성장 펀드`(소수 — TLD는 숫자로 시작하지 않음), `ＳＫ하이닉스` → `SK하이닉스`. 실제 reviews/*.json 카드 136장 생략 0(기존 시험 유지).
- **과도한 차단(명시)**: `Amazon.com`·`Booking.com`처럼 도메인이 든 실제 회사명은 이름이 생략되고 [시장 코드]만 나온다(현재 reviews에는 없음). 소수점 뒤 글자(예 `1.가`)도 생략될 수 있다.
- 티커: 식별자·상태 키·snapshotOk 계약은 그대로. 알림 출력에서만 도메인 모양(EVIL.COM, A.B.CD)이면 점을 `·`로 바꿔 `[US EVIL·COM] (코드 점 표시 변경)`으로 안내. BRK.B·BF-B·005930은 그대로.
- 평문 전송 유지(parse_mode 없음), 근거 URL·원문 없음, 외부 호출 없음. 길이·10행·생략 수·머리/꼬리·합의 표시 회귀는 도메인 모양 15자 티커 40장 포함 시험.

### 시험(R3)
- alert-rules 36/36(새 시험 1건은 수정 전 코드에서 실패 확인).
- 전체 `node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs`(jsdom NODE_PATH): 2761 중 pass 2759·fail 0·skip 2(기존 TZ skip).
- `node tools/scan-secrets.cjs`: findings 0. 화면(HTML) 변경 없음 → 브라우저 확인 대상 아님.

### 미검증·순태씨 결정
- 실제 텔레그램이 도메인 모양 문자열을 링크로 바꾸는지는 시험하지 않음(정적·합성만).
- 운영 반영 = 지피 APPROVE 뒤 순태씨 '올려' → main 병합 → 순태씨가 GAS 'HAS 알림'의 alert-rules.gs 내용을 새 has/alert-rules.js로 교체(초기화 재실행 금지, 상태·STOP 유지).

## R2 — 지피 1330 CR-ALERT-DETAIL 반영
- CR-ALERT-DETAIL-1(길이): 끝 자르기(clip)를 새 검토 안내에서 없앴다. updateText가 머리(파일·기준 시각)와 꼬리(`근거: HAS 참조` + 자문 아님 문구)를 먼저 확보하고, cardLines(d, now, budget)가 남은 길이 안에 **완전한 행만** 넣는다. 다음 행을 넣어도 '… 외 n종목' 자리가 남는 경우에만 넣고, 생략 수 = 전체 − 포함 수. 이름은 24글자(코드 포인트 기준, 서로게이트 안 쪼갬)로 줄인다. 실제 최장 조합(15자 티커·60자 이름(한글·이모지)·추가 매수 보류 문구·가장 긴 합의 문구) 1/9/10/11/40장 모두 1500자 안, 머리·꼬리·생략 수 보전 시험.
- CR-ALERT-DETAIL-2(이름): 행 형식을 `• [시장 코드] 이름 판단 · 합의`로 바꿔 검증된 시장·종목코드를 항상 앞에 둔다. 이름에 제어·서식(방향 제어·폭 없는 문자)·줄/문단 구분·사용자 영역·서로게이트 단독 문자, `://`·`www.`·`@`·`http:`·주요 도메인 꼴, 판단 기호(🟢🔵🟡🟠🔴🧠🤝🧑⚖⌛⏰•…)·'매수·매도·판단·근거·합의·보류·비중·투자 자문·HAS ' 같은 문구가 있으면 이름을 쓰지 않고 `(종목명 형식 이상 — 이름 생략)`으로 표시한다(스냅샷은 앱과 같은 계약이라 유지, 평문 전송 유지). 이름 = 코드면 생략, '코드 ' 로 시작하면 코드 중복만 뺀다. 실제 reviews/*.json 카드 136장 이름은 하나도 생략되지 않음(시험으로 고정). 예외: 'Amazon.com'처럼 도메인 꼴 이름은 보수적으로 생략된다.
- 합의 안전 경계: 알림에서는 'agreed'를 `🤝 지피 합의 기록(미검증) · 클로 의견`으로 낮췄다(앱 화면 '🤝 지피 합의'와 의도적으로 다름 — 엄격 합의 계약 구현 때 앱과 함께 바꿈). 다른 합의 상태 문구는 앱과 같고 시험으로 대조. 엄격 합의 발행은 계속 비활성.

### 실제 파일로 본 예(reviews/holdings-latest.json, 12-02 08:58)
```
HAS 새 검토 — 보유 종목 검토(기준 2026-12-02 08:58 KST)
• [US NVDA] 엔비디아 🟠 비중 축소 검토 · 🧑 클로 단독 의견
• [US SOXL] (반도체 3배 레버리지) 🟠 비중 축소 검토 · 🧑 클로 단독 의견
…(10줄)
… 외 14종목
근거: HAS 참조
AI 참고 안내이며 투자 자문 아님 · 최종 결정은 순태씨
```

### 시험
- alert-rules 35/35(새 2건: 길이·생략 수·서로게이트, 이름 15종 이상 사례·정상 이름 보존·실제 파일 이름; 판단×합의 대조는 agreed만 '미검증' 문구로 갱신).
- 전체(제외 없음) 2760 중 pass 2758·fail 0·skip 2(기존 TZ). scan-secrets findings 0. HTML 무변경 → live-data-edits 해당 없음.
- 미검증: 실제 텔레그램 표시(순태씨 PC 설치 전, 클로는 GAS 미접근).

### 다음
- 지피: GPT-REVIEW-alert-detail-20261202-HHMM.md로 이 HEAD 재검토.
- 순태씨: 지피 APPROVE 뒤 '올려'하면 main 병합 → 설치한 GAS의 alert-rules 파일 1개만 교체하면 알림에 종목·판단이 나옵니다.

---
(이하 R1 보고)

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
