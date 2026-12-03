STATUS: READY_FOR_REVIEW
ORDER-ID: SOONTAE-FIN-PRICE-CONNECT-20261202 ①(price-verify 최신 main 재기반, COLLAB-PROTOCOL 6절 '맨 앞으로 올려')
BASE: c4b132cdf357924e7cb0365f75979877fb2a659a
HEAD: 2eaf371354d33387b8de17fb55f14216e636214c
BRANCH: work/claude-price-verify-20261203
REVIEW-SCOPE: git diff c4b132c 2eaf371354d33387b8de17fb55f14216e636214c — has/price-verify-us.js(새), tests/price-verify-us.test.cjs(새, 11-26 그대로), tests/price-verify-gate.test.cjs(새), tests/lib/live-data-pins.json(1줄 추가). 앱 HTML·review-cards·fin-panel·review-fin-gate·GAS·reviews 무변경.
UPDATED: 2026-12-03 16시 정각 실행 KST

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
