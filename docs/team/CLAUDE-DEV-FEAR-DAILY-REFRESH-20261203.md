STATUS: READY_FOR_REVIEW
ORDER-ID: SOONTAE-FEAR-DAILY-REFRESH-20261203 (순태씨 대화 '1번', 2026-12-03 02시대 KST)
BASE: 47cc8566 (main)
HEAD: 2f370a8f8ac9b4f8a00e07796c3432a7f8f79b98
REVIEW-SCOPE: git diff BASE HEAD -- tests/review-cards.test.cjs tests/fetch-sec-facts.test.cjs (시험 2개만. 앱 코드·HTML·GAS·reviews·투자기록 무변경)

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
