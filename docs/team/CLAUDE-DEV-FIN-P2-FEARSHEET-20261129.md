STATUS: READY_FOR_REVIEW
ORDER-ID: GPT-REVIEW-fin-p2-fearsheet-20261129-0930 CR-FIN-P2-R1~R3 (원 CR: GPT-REVIEW-fin-postmerge-20261128-1730 CR-FIN-P2)
BRANCH: work/claude-fin-p2-fearsheet-20261129
BASE: 50ebea1a63db1b8a7ac3ca68218e0f94a4739910 (지피 0930 검토 HEAD; 그 사이 main docs만 병합 04c3f1c)
HEAD: 26cacf1c8a35d1bbd8de5ef0da690c38d63ae088
REVIEW-SCOPE: git diff 50ebea1 26cacf1 -- gas/has-fear-sheet.gs tests/fear-sheet-gas.test.cjs (전체 P2 = git diff 5af5e22 26cacf1 -- 같은 두 파일). 화면 변경 없음, 실제 시트·트리거·GAS 배포 없음.
UPDATED: 2026-11-29 10시대 KST

# CR-FIN-P2-R1~R3 반영 (11-29 10시 정각)

## 지적 → 변경 (gas/has-fear-sheet.gs)
| 지적 | 변경 |
|---|---|
| R1 history 중복이어도 latest 항상 교체 → 과거 세대로 역행 | latest 현재 세대·generatedAt을 읽어 **실제 순간** 비교: 새 것이 더 이전이면 `held/older-generation`(아무것도 안 씀), 같은 시각 다른 세대·같은 세대 다른 시각 → `fear-sheet-conflict:*` 중단, 같은 세대 같은 내용 → latest 그대로(`unchanged`), 같은 세대 다른 내용 → 충돌 중단. 세대 ID 사전순 비교 없음(시험: 'zzz-older'도 보류). 섞인 세대·시각 없음 → `latest-unrecognized` 중단 |
| R1 Date 셀 처리 | 비교 키 정규화: B열 Date/문자열 → 실제 순간 ISO, J열 Date → 시트 시간대 yyyy-MM-dd. A열(기록시각) 비교 제외 |
| R1 history 한 행만 일치해도 완료 | 같은 세대 행 전체(행 수·시장·순위·티커·하락률·가격·통화·기준일·출처·판단, 순서 포함)가 기대값과 같을 때만 완료. 다르면 `history-incomplete:<세대>` 변경 없이 중단(복구 필요). history에 같은 시각 다른 세대 → 충돌 |
| R1 응답 유실·부분 쓰기 | 시험: 쓰기 성공 후 예외 → 재실행 시 history 중복 없음·latest 1회 완성 / latest 성공 후 예외 → 재실행 unchanged / 1행만 쓰고 실패 → 재실행 incomplete 중단. 문서에서 "실패 시 직전본 보존 보장" 표현 삭제(실제 원자성 미확인 명시) |
| R2 setup 잠금 없음·트리거 삭제 후 생성 | setup도 같은 script lock(busy면 변경 없음). 변경 전 사전검사(트리거·기존 탭 머리글·관리 영역). 정상 트리거 1개면 유지(삭제·재생성 없음), 없을 때만 생성, 2개 이상·CLOCK 아님 → 변경 없이 중단. 생성 실패 시 삭제된 것 없음 → 재실행으로 1개. ID 저장 실패 시 생성된 시트 주소를 오류로 보고. 소스에 deleteTrigger 없음 |
| R2 flush 없이 해제 | history setValues → `SpreadsheetApp.flush()` → latest setValues → flush → 해제(finally, 해제 예외도 처리). flush 실패 → `fear-sheet-flush-failed:<탭> (기록 확정 여부 미확인)`, history flush 실패 시 latest 시작 안 함. 설정 끝에도 flush. 스크립트 잠금은 사람의 직접 편집을 막지 못함을 머리 주석에 명시 |
| R2 latest setNumberFormat이 기존 서식 변경 | 쓰기 경로에서 latest 서식 변경 제거. latest A2:L21 글자 열(A~D,F,I~L) 서식은 **설정에서만** 맞추고, 쓰기는 서식이 '@'가 아니면 `latest-format-not-managed`로 중단. history는 마지막 행 아래 새 칸의 서식만(기존 행 값·서식 불변 시험). 숫자 열 E·G·H는 숫자 유지 |
| R3 A:L 내부 메모·수식 미보호 | latest 고정 관리 영역 A1:L21만 한 번의 setValues로 교체(이전: 마지막 행까지 가변). 21행 밖 자료(A30 메모) → `outside-managed-area`, 영역 안 수식(G5) 또는 머리글 수식(같은 표시값) → `formula-in-managed-area`, 모두 변경 없이 중단. history는 머리글 수식 검사 |
| R3 수식 해석 문자열 | 쓰기 전 계약: 세대 `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$`, generatedAt ISO Z, 통화 KR=KRW·US=USD, 출처 허용 목록(yahoo-chart-v8-via-gas), 기준일 yyyy-MM-dd, 판단 '판단 보류', 티커 KR 6자리·US 형식, 하락률·가격 유한 숫자. 모든 텍스트 `=,+,-,@` 시작 거부 → `fear-sheet-unsafe-value:<항목>` 쓰기 전 중단 |

## 시험
- tests/fear-sheet-gas.test.cjs 29건(이전 13): 설정 잠금·재실행 무변경·동시 실행(첫 실행 중 setup/write busy)·중복/이상 트리거·트리거 생성 실패·ID 저장 실패·기존 시트 사전검사 / 열기 실패 / 미설정 / 머리글·열·머리글 수식 / A30 메모·G5 수식·서식 미관리 / 쓰기 순서 history→flush→latest→flush→해제 / flush 실패 / history 보존·새 칸만 서식·latest 서식 무변경 / KR만 있는 불완전 세대 / 부분 쓰기 재시도 / 응답 유실 재실행 / g1→g2→g1 보류 / 같은 시각 다른 세대·같은 세대 다른 시각 / Date 셀 정규화 unchanged / 같은 세대 다른 내용 / 섞인 latest / 고정 영역 A1:L21·실패 주입 / 후보 없음 재실행 / 미공개·잘못된 요약 / 위험 문자열 8종 / **실제 has/universe-screen.js validateSummary·rank 결합 합성 요약**(401종목, 006800 앞 0 문자열 유지) / 실제 validator가 통과시키는 '=1+1' 세대·IMPORTXML 출처·'@x' 통화를 시트 작성기가 쓰기 전 보류 / 앞 0 보고 읽기 전용 / 원문 정적 검사.
- 전체 `node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs`(jsdom NODE_PATH): 2526 중 pass 2522 · fail 2 · skip 2. 실패 2건(portable proof…, independent: original source…)은 origin/main 작업 트리에서 같은 파일 단독 실행으로 동일 실패 재현(보호 목록 문제, fin-wire 최종 통합 큐).
- `node tools/scan-secrets.cjs` findings 0.

## 보호 핀
- main 핀 없음. fin-wire 브랜치 live-data-pins.json의 gas/has-fear-sheet.gs는 승인 후 최종 통합에서만 새 해시 25e79d5923f4bdd939e881d590870faae4f6668deaa3305b831df3935b346fe3 로 갱신(이전 보고의 b3b7920e… 대체).

## 미완료·미검증
- 실제 Apps Script 미실행(가짜 객체만). 실제 setValues 원자성·flush 후 저장 확정·getNumberFormats 기본값 문자열·getFormulas·LockService 대기, 실제 Sheets가 '2026-11-27'·ISO 문자열을 Date로 바꾸는지 여부 미확인(코드는 양쪽 모두 처리).
- 기존 배포 시트는 latest A2:L21 글자 서식이 안 맞을 수 있어, 반영 시 설정(hasFearSheetSetup) 1회 재실행 필요(사람 실행·별도 승인). 기존 latest가 21행을 넘거나 수식이 있으면 설정·쓰기 모두 중단 → 사람이 확인.
- 이전 세대 재전달 시 history에도 기록하지 않음(보수적 보류). 기존 history 복구·수동 편집 없음.

## 순태씨 결정 필요(나중에)
- 이 수정본을 실제 GAS에 반영할지·설정 재실행(별도 승인). 과거 history 앞 0 빠진 국내 티커 처리 여부.

---
# (이전) CR-FIN-P2 08시 보고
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
