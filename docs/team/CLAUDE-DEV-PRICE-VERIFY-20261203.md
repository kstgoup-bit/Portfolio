STATUS: READY_FOR_REVIEW
ORDER-ID: SOONTAE-FIN-PRICE-CONNECT-20261202 ① + SOONTAE 시세 검증 기준 결정(2026-12-03 20시대 '이 기준으로 가자', COLLAB-PROTOCOL 6절)
BASE: c4b132cdf357924e7cb0365f75979877fb2a659a
HEAD: c9001173077c764ed12ac1c862db79f95e16906e
BRANCH: work/claude-price-verify-20261203
REVIEW-SCOPE: git diff c4b132c c9001173077c764ed12ac1c862db79f95e16906e (이전 검토 요청 2eaf371 포함 전체). 이번 추가분만 보려면 git diff 2eaf371 c900117 — has/price-verify-us.js, tests/price-verify-us.test.cjs, tests/price-verify-gate.test.cjs, tests/lib/live-data-pins.json(1줄). 앱 HTML·review-cards·fin-panel·review-fin-gate·GAS·reviews 무변경, 앱 미연결 유지.
UPDATED: 2026-12-03 22시 정각 실행 KST

## 22시 정각 추가 단위 — 순태씨 결정 반영(c900117)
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
