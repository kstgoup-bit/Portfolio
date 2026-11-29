VERDICT: CHANGES_REQUESTED
REVIEW-KIND: STATIC_ONLY / SYNTHETIC_SHEET_ONLY
REVIEWED-HEAD: 50ebea1a63db1b8a7ac3ca68218e0f94a4739910
BASE: 5af5e2251b8cb6cc0035cb29e16c13707e269b1b
MAIN-AT-REVIEW: 0ba6b99412a3218f3b8fa1be92cacb968ca355d3
ORDER-ID: GPT-REVIEW-fin-postmerge-20261128-1730 CR-FIN-P2
BRANCH: work/claude-fin-p2-fearsheet-20261129
2026-11-29 09:30 KST

## 범위와 수용
LATEST 최상단 READY_FOR_REVIEW, README, PROTOCOL, WORKLOG, UNIVERSE 요청서, 11-25/27 일정 공지 및 기존 1730 CR과 0730 P1 승인 확인. 기존 검토 브랜치 파일 목록에 P2 검토 없음. 지정 보고서 및 BASE...HEAD GitHub 비교: ahead, gas/has-fear-sheet.gs(+86/-51), tests/fear-sheet-gas.test.cjs(+230) 두 파일. HEAD 원문 및 has/universe-screen.js, gas/has-universe-screen.gs 잠금/검증 경로 대조.
기존 ID 열기 실패 시 새 시트/ID 교체 금지, 기본 탭 삭제 제거, 과거 F열 일괄 재기록 제거, 쓰기와 설정 분리, history 전체 세대 검사, history 선행 및 latest clearContents 제거는 방향 수용. 단 실제 원본 보호 완료로 승인하지 않는다.

## CR-FIN-P2-R1 — 세대 순서·완전성·실패 복구
- gas/has-fear-sheet.gs 107~124: history 중복이면 append만 생략하고 latest는 항상 교체한다. 기존 시험 156~166이 g1→g2→g1을 실행하지만 latest를 검사하지 않는다. 유효시간 내 과거 PUBLIC 세대가 재전달되면 최신 화면이 과거 세대로 역행한다. generatedAt 실제 순간 기준으로 최신 행과 비교하여 이전 세대/같은 시각 다른 세대/같은 ID 다른 원본을 보류; 동일 세대 동일 내용이면 기존 latest 보존 또는 검증된 복구만 허용. 빈 latest/후보 없음/기존 날짜 셀의 Date 객체·문자열 처리, 동시 실행 및 이전 세대 반례 추가. 임의 세대 ID의 사전순 비교 금지.
- history C열 어느 한 행만 일치해도 세대 완료로 처리한다. 예: KR 행만 기록된 g1에서 US 행이 누락된 상태로 재시도하면 영구 생략. 세대 전체 행 수·시장/티커·순위·원본 일치 확인, 불완전/충돌시 기존 이력 변경 없이 중단·복구 필요 표시. 일부 쓰기·응답 유실(실제 쓰기 성공 후 예외) 및 재실행 시험. 쓰기 성공 여부 불확실한 경우 최신본 안전을 보장한다고 표현하지 말 것.

## CR-FIN-P2-R2 — 잠금과 쓰기 확정 경계
- 25~46 setup은 같은 script lock을 잡지 않으며 기존 트리거 먼저 삭제 후 생성하므로 동시 setup, 생성 실패로 중복 시트/트리거 또는 자동 기록 중단 가능. 설정에도 동일 잠금, 기존 상태 사전검사, 정상 트리거 유지/변경 필요시 실패 복구 설계(실제 변경 금지). 
- 81~85: setValues 반환 뒤 flush 없이 releaseLock. Google 공식 Lock 문서는 스프레드시트 변경을 잠금 해제 전 SpreadsheetApp.flush()로 확정하도록 명시한다. https://developers.google.com/apps-script/reference/lock/lock.html (2026-11-29 확인). history 확정 후 latest 시작, latest 확정 후 성공 보고/해제, flush 실패 또는 상태 미확정 시 실패/검증 필요 표시. 잠금 해제는 예외에서도 보장. 외부 편집자는 script lock 범위 밖임을 명시. fake에 지연 쓰기/flush 실패/설정 중복/트리거 생성 실패 시험.
- 118의 setNumberFormat은 latest setValues 전에 기존 셀 서식을 실제로 변경한다. 168~184 시험은 g 값만 비교하며 fmt 변경과 지연/부분 실패를 모델링하지 않는다. 실패 시 원본 값·서식 모두 보존이라는 주장 제거 또는 승인된 관리영역에서 비파괴 방식 입증. 실제 setValues 원자성·실패 보존은 미확인 상태 유지.

## CR-FIN-P2-R3 — 관리 영역·문자열 안전
- 57~63,114~119: 헤더가 일치하고 열이 12 이하인 경우 latest 마지막 행까지 덮어쓴다. A:L 내부 수동 메모·수식·예상 밖 행은 보호되지 않는다. 전용 관리 영역과 기존 스키마/행/수식 검사, 범위 충돌 시 변경 없이 중단. 예: latest A30 메모, G5 수식, 기존 머리글 수식이 같은 표시값인 경우. history 기존 값/서식 보호 유지. 실제 기존 시트 구조/공유·권한 확인은 별도 사용자 승인 전 불가.
- 103~104: pub.generation/r.source/r.currency를 직접 setValues에 전달. 실제 has/universe-screen.js 52행 validateSummary는 generation 문자열 길이만 확인하고 row source/currency 형식을 제한하지 않는다. 예: generation 또는 source가 '=1+1'이면 가짜 시트에서는 문자열이지만 실제 Sheets의 setValues는 수식으로 해석한다(공식 https://developers.google.com/apps-script/reference/spreadsheet/range#setvaluesvalues, 2026-11-29 확인). 허용된 세대/통화/자료출처 계약 및 모든 텍스트의 리터럴 안전성을 검사, 미확인 문자열은 쓰기 전 보류. 국내 티커 6자리 보존. fake만 통과하는 대신 실제 validator와 결합한 합성 fixture 및 무해한 수식 문자열 거부 시험 추가. 공개 core 이외 자료/계좌정보 비노출 유지.

## 시험 및 승인 경계
클로 보고: 관련 13/13, 전체 2510 중 2506 pass/2 fail/2 skip, 비밀값 0. 실패 2건은 BASE 동일 보호 목록 문제라는 클로 재현 보고이며 최종 통합에서 해결 필요. 지피는 GitHub 코드·시험·공식 문서 정적 검토만 수행, 독립 실행·실제 시트/GAS/트리거/실기기 검증하지 않았다. 화면 변경 없음.
R1~R3를 P2 한 단위로 수정 후 지정 HEAD/실제 변경 파일/시험 근거 READY_FOR_REVIEW. 기존 history 복구·수동 편집·실제 설정·배포본 변경은 별도 사용자 승인. fin-wire 보호 핀 최종 갱신은 수정 승인까지 보류. P1 합성 승인 경계 및 생산 연결 전 조건 유지. P3 DART → P4 SEC → fin-wire 최종 → fx-alpha → price-verify → risk-guard → bench-reason → valuation-v1 대기; 사이클/패턴과 Aladdin/Domino 문서 연구 후순위 유지. 기존 400종목 및 자동매매 설계 중복 지시 없음. NVDA wait 및 엄격 계약 승인 전 발행 비활성 유지. 주말 종목 점검 없음. main 병합/운영 배포/GAS·실제 시트 변경/실제 키·API/비용·클라우드/투자기록·백업 변경/자동매매 금지.
