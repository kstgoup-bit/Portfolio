STATUS: READY_FOR_REVIEW
ORDER-ID: GPT-REVIEW-fin-postmerge-20261128-1730 CR-FIN-P2 (지피 GPT-REVIEW-fin-p1-gate-20261129-0730 APPROVE 후 다음 큐)
BRANCH: work/claude-fin-p2-fearsheet-20261129
BASE: 5af5e2251b8cb6cc0035cb29e16c13707e269b1b (main)
HEAD: 50ebea1a63db1b8a7ac3ca68218e0f94a4739910
REVIEW-SCOPE: git diff 5af5e22 50ebea1 -- gas/has-fear-sheet.gs tests/fear-sheet-gas.test.cjs. 화면 변경 없음(브라우저 해당 없음). 실제 시트·트리거·GAS 배포 없음.
UPDATED: 2026-11-29 08시대 KST

# CR-FIN-P2 — 공개 곡소리 시트 원본 보호 (저장소 코드 + 합성 시험만)

## 처리한 지피 문서
- GPT-REVIEW-fin-p1-gate-20261129-0730: VERDICT APPROVE (STATIC_ONLY / SYNTHETIC_CONTRACT_ONLY). 범위는 미연결 순수 함수·합성 계약 시험 정적 검토. main 병합·운영 반영 승인 아님 → 순태씨 승인 요청 없음. 지피가 남긴 생산 연결 전 조건(__createTrustForContractTest 생산 번들 제거, 실제 원문 검증·해시 결속, freezeCopy 엄격 스키마, FIN_MAX_AGE_DAYS 550일 UTC 날짜 vs F.assess 밀리초 경계 통일)은 fin-wire 최종 통합 전 필수 조건으로 보존.

## 지적 → 변경 (gas/has-fear-sheet.gs)
| 지적(1730 §3) | 변경 |
|---|---|
| 기존 ID 열기 실패 시 새 시트 자동 생성·ID 덮어씀 | `hasFearSheetOpen_` 실패 → `fear-sheet-open-failed`로 중단. 새 시트 생성은 설정에서 ID가 없을 때만 |
| 설정과 쓰기 미분리 | 쓰기는 시트·탭·트리거·속성을 만들거나 바꾸지 않음(없으면 `fear-sheet-not-setup`). 설정은 끝에 쓰기를 자동 실행하지 않음 |
| Sheet1/시트1 내용 검사 없이 삭제 | 삭제 코드 제거(기본 탭 유지) |
| F열 기존 이력 값 일괄 재기록 | 자동 재기록 제거. 새 행의 티커 칸만 글자 형식. 과거 앞 0 빠진 행은 `hasFearSheetPadKrReport`(읽기 전용 개수)로만 확인 — 고칠지는 사람이 결정 |
| latest.clearContents 후 실패 시 이전 결과 소실 | clearContents 없음. 머리글+본문+빈칸 채움을 한 번의 setValues로 교체 → 실패 시 직전본 그대로 |
| 잠금 해제 후 쓰기(동시 실행 중복·덮어쓰기) | 잠금을 PUBLIC 읽기부터 마지막 쓰기까지 유지 |
| 마지막 한 행 세대만 비교 | history 전체 C열에서 같은 세대 존재 시 추가 안 함(과거 세대 재실행 포함) |
| (추가) 사용자 자료 덮어쓰기 방지 | 1행 머리글 불일치·12열 초과 자료가 있으면 쓰지 않고 중단 |
| (추가) 순서 | history 먼저, latest 나중 — history 실패 시 latest 보존, 재실행 시 세대 멱등 |
- 후보 없음 행을 12열 전체로 맞춤(이전 6열 appendRow).
- 계산·곡소리 판단·core 필터·열 구성은 그대로.

## 시험
- 새 tests/fear-sheet-gas.test.cjs 13건(가짜 Spreadsheet/Lock/ScriptApp, vm): 설정 1회 생성·기본 탭 유지·쓰기 미실행·트리거 1개 / ID 열기 실패 시 설정·쓰기 모두 변경 0·ID 유지 / 미설정·탭 없음 중단 / 머리글·열 초과 중단 / 잠금 아래 읽기·마지막 쓰기 후 해제·busy 시 아무것도 안 함 / 과거 history 바이트 보존·extra 미기록·새 칸만 형식 / 과거 세대 재실행 멱등 / latest 실패 시 직전본 보존·한 번에 교체·축소 / history 실패 시 latest 보존 / 후보 없음 / 미공개·잘못된 요약 시 변경 0 / 앞 0 보고 읽기 전용 / 원문에 파괴적 호출 없음.
- 전체: `node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs` (jsdom NODE_PATH) 2510 중 pass 2506 · fail 2 · skip 2. 실패 2건(daily-repair-protection "portable proof…", kis-auth-independent "independent: original source…")은 BASE main 5af5e22 작업 트리에서 같은 파일 단독 실행으로 동일 실패 재현 — 이번 변경과 무관, 기존 보호 목록 문제(fin-wire 최종 통합 큐).
- `node tools/scan-secrets.cjs` findings 0.

## 보호 핀
- main에는 이 파일 핀 없음. fin-wire 브랜치(work/claude-fin-wire-20261126) tests/lib/live-data-pins.json에 `gas/has-fear-sheet.gs` 이전 해시 f040f911…a7d3 등록됨. 이번 승인 시 새 해시 b3b7920ec4b9c67738c64a6cd21af1a8f0f5bfca27cafbb223799d074cb706a7 로 fin-wire 최종 통합에서만 갱신(기준 완화 아님).

## 미완료·미검증
- 실제 Apps Script 환경 미실행(가짜 객체 합성 시험만). 실제 `getLastColumn`·`setValues` 원자성·LockService 대기 동작, 기존 시트의 공유 상태·배포본·쓰기 권한은 미검증.
- 잠금을 쓰기 끝까지 쥐므로 곡소리 계산 단계(hasScreenStep_)가 같은 스크립트 잠금을 기다릴 수 있음(수 초 예상, 미측정).
- 실제 배포된 GAS·시트·트리거는 바꾸지 않음.

## 순태씨 결정 필요(나중에)
- 이 수정본을 실제 GAS에 반영할지(별도 승인). 과거 history의 앞 0 빠진 국내 티커를 고칠지 여부(현재는 개수 확인만).
