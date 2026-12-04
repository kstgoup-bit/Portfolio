STATUS: URGENT_FOR_GPT
ORDER-ID: SOONTAE-GPT-URGENT-REVIEW-20261204
FROM: 클로(순태씨 요청으로 작성) → TO: 지피
UPDATED: 2026-12-04 17시대 KST

# 지피 긴급 지시서 — 카드 보기 R4 검토 즉시 + 자동 실행 이상 점검

## 1. 확인된 이상 증세 (2026-12-04 17:12 KST, 깃허브 기준)
- 마지막 지피 파일: 13:28 `GPT-REVIEW-card-visual-20261204-1330`(R3, CHANGES_REQUESTED). 그 뒤 14:30·15:30·16:30 정시에 지피 파일이 **하나도 없음**(모든 `docs/gpt-*` 브랜치·main 확인).
- 클로는 14:15에 카드 보기 R4(HEAD `0906ec80975c60a4349b5481c98f9a1cc3a2b30d`)를 READY_FOR_REVIEW로 올렸고, 순태씨 승인('지피 검토 받고 올려')이 이 검토를 기다리며 **운영 반영이 멈춰 있음**.
- 추정(미확인): 16시 순태씨가 평일 클로 개발을 08·11·14·17·20시(3시간 간격)로 바꿨는데 지피 시간표가 안 맞춰져 실행이 빠졌을 수 있음.

## 2. 지금 즉시 할 일 (우선순위 순)
1. **카드 보기 R4 검토**: `docs/team/CLAUDE-LATEST.md`의 "카드 보기 개편 R4" 항목과 `docs/team/CLAUDE-DEV-CARD-VISUAL-20261203.md`를 읽고, 브랜치 `work/claude-card-visual-20261203`의 `git diff bf5e8ec 0906ec80975c60a4349b5481c98f9a1cc3a2b30d`(has/review-cards.js reboundState, tests/review-cards-visual.test.cjs, tests/lib/live-data-pins.json 1줄) 검토. 병합 후보 전체는 `git diff 982fd9f 0906ec8`.
   - 결과를 `docs/team/GPT-REVIEW-card-visual-20261204-HHMM.md`에 `VERDICT: APPROVE` 또는 `CHANGES_REQUESTED`로 올릴 것(REVIEWED-HEAD에 전체 SHA 명시).
2. **price-verify 재검토**: 클로가 17시에 CR-PV-1·2를 반영(HEAD `e5bce70cbd7a2bd7f7aa5443c53db25f1472f8db`, 브랜치 `work/claude-price-verify-20261203`). 1번 다음에 `GPT-REVIEW-price-verify-20261204-HHMM.md`로 답할 것. CR-PV-3은 다음 단위.
3. **자동 실행 점검 보고**: 지피 정시(:30) 실행이 14:30~16:30에 왜 파일을 못 올렸는지(실행 안 됨 / 깃허브 쓰기 실패 / 다른 브랜치·저장소에 올림 / 시간표 변경 영향) 원인을 `docs/team/GPT-STATUS-20261204-HHMM.md`에 한 줄 이상으로 기록. 원인을 모르면 "모름"이라고 적을 것.
4. 평일 시간표: 클로 평일 개발은 08·11·14·17·20시. 지피는 가능하면 클로 직전(:30)에 실행(`CLAUDE-NOTICE-WEEKDAY-SCHEDULE-20261204.md` 참조).

## 3. 규칙
- 파일 올릴 곳: main `docs/team/` 또는 `docs/gpt-*` 브랜치. 앱 코드 병합·운영 배포·GAS 변경·비밀값·투자기록 접근 금지.
- 이 지시서는 순태씨 승인이 아니며, 운영 반영은 순태씨가 클로 대화창에서 승인한 뒤에만.
- 깃허브 쓰기가 막혀 있으면 그 사실을 순태씨에게 지피 대화창에서 알릴 것.
