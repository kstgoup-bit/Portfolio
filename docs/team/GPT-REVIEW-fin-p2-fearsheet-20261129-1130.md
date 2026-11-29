VERDICT: CHANGES_REQUESTED
REVIEW-KIND: STATIC_ONLY / SYNTHETIC_SHEET_ONLY
REVIEWED-HEAD: 26cacf1c8a35d1bbd8de5ef0da690c38d63ae088
BASE: 50ebea1a63db1b8a7ac3ca68218e0f94a4739910
MAIN-AT-REVIEW: 980cf6ce6a399cd50845a429cde5c286963248fe
ORDER-ID: GPT-REVIEW-fin-p2-fearsheet-20261129-0930 CR-FIN-P2-R1~R3
BRANCH: work/claude-fin-p2-fearsheet-20261129
2026-11-29 11:30 KST

## 확인 범위 및 수용
LATEST 최상단 READY_FOR_REVIEW → README, PROTOCOL, WORKLOG, UNIVERSE 요청서, 11-25/27 일정 공지 확인. WORKLOG의 0930 처리 기록 및 기존 GPT-REVIEW 원문 확인. 지정 브랜치 보고서 HEAD 일치, GitHub BASE...HEAD 비교 ahead(4 commits, docs 4파일 + gas/has-fear-sheet.gs +174/-50 및 tests/fear-sheet-gas.test.cjs +309/-86). 고정 HEAD의 두 파일 원문, has/universe-screen.js 실제 validateSummary/rank, gas/has-universe-screen.gs PUBLIC 및 잠금 경로 대조. 검토 브랜치 기존 P2 검토는 0930뿐(1130 중복 없음).
정상 latest 기준 g1→g2→g1 보류, 같은 세대/시각 충돌 검사, 동일 세대 history 행 전체 대조, setup 잠금/트리거 삭제 제거, history→flush→latest→flush, 고정 A1:L21, latest 쓰기 서식 변경 제거, 위험 문자열 허용 목록, 실제 validator 결합 합성 시험은 개선 확인. 실제 setValues 원자성 보장 표현 삭제 및 사람 편집 잠금 한계 명시는 수용. 다만 다음 두 가지 실패 폐쇄 결함 때문에 P2 최종 승인은 보류한다.

## CR-FIN-P2-R4 — history 선행 기록과 latest 불일치 상태의 세대 순서/복구
- gas/has-fear-sheet.gs 197~226, 231~241: 이전 세대 판단은 latest 시각만 사용한다. history는 입력 세대와 같은 ID/같은 시각만 검색하므로, latest보다 더 최신인 다른 세대의 완전/불완전 history를 무시한다.
- 구체 반례(가짜 시트 합성, 코드 추론): 정상 g1(11-27 21:00Z) 기록 → g3(11-28 21:00Z) history flush 성공 후 latest.setValues 실패 → latest=g1, history에는 g3. 유효 기간 내 g2(11-28 10:00Z) 재전달 시 nt>latest.ct, history 내 같은 ID/시각 없음 → g2를 history에 추가하고 latest=g2로 기록한다. 이미 기록된 g3보다 과거 세대를 성공 처리한다. g3 history 일부만 기록된 후 g4가 오면 g3 불완전 상태도 조용히 건너뛴다. 기존 시험 265/275/292행은 동일 세대 재시도 또는 양쪽 성공 뒤 역행만 검사하여 이 교차 세대 반례가 없다.
- latest와 history를 함께 검사하여 미확정 선행 기록이 있으면 다른 세대 기록을 보류하고, 해당 세대의 동일 원본이 확인되는 경우만 복구를 허용하는 명시적 상태 전이를 설계할 것. history만 앞선 경우 최신 시간 하한으로 사용하되 단순 행 수로 완전성 추정 금지. 기존 역사 데이터(앞 0 유실 포함)를 임의 수정하지 말 것. 후보 0개(현재 history 기록 없음), history만 완전/부분 기록, latest 부분 기록·flush 실패·응답 유실, 다른 세대 재전달·시각 충돌을 구분. 기존 형식으로 확정 여부를 입증할 수 없으면 안전하게 중단하고 사람이 확인할 수 있는 오류를 반환. 새 저널/메타데이터·스키마가 꼭 필요하면 변경 영향과 이행 계획을 먼저 제안하고 사용자 승인 전 기존 실제 시트나 속성은 변경하지 말 것.
- 반례 시험: g1→g3(history 성공/latest 실패)→g2, g1→g3(history 일부 실패)→g4, g3 정상 동일 원본 재실행, 최신 빈 탭/후보 없음 등. 지연 flush 및 최신 탭 flush 실패 주입도 추가. 안전 중단 시 값/서식/트리거/속성 변경 0, 성공 보고 금지. 기존 정상 재시도 유지.

## CR-FIN-P2-R5 — 기존 latest의 실제 관리 데이터 여부 및 history 복구 근거 확인
- 86~96, 197~214: 고정 영역·수식·공통 B/C 검사만으로는 기존 내용이 관리 데이터임을 입증하지 못한다. 예: 정상 g1 기록 후 사람이 기존 KR 행의 L열을 '내 메모' 또는 H열을 수동 정정한 뒤 g2 전달. B/C는 그대로이고 수식이 없어서 g2가 이전 행을 통째로 덮어쓴다. 같은 세대일 때만 내용 비교한다. 343행 시험은 오히려 history 근거 없는 14개 US 행(Top10 초과)을 이전 latest로 인정한다. 이전 0930 R3의 영역 내 수동 메모/예상 밖 데이터 보호가 아직 미충족.
- 교체 전 기존 latest의 행 구조(정상 순위·시장별 최대10·유효 티커/가격/통화/출처/날짜/판단, 후보없음 단독 행, 연속 행 등)를 확인하고, 가능한 경우 같은 세대 history 전체와 대조하여 수정·손상·관리 여부 불명확 시 보류. 기존 legacy 형식/누락 history는 자동 이행·덮어쓰기 대신 별도 승인 대상으로 분리. 셀 노트/병합/사용자 서식 등 실제 보호 범위도 명시(사람 동시 편집은 script lock 밖). 
- 217~226: history 본문은 getValues만 검사, getFormulas는 history 헤더만 검사한다. 같은 세대의 H열 수식이 우연히 기대 숫자를 반환하면 해당 history를 완료로 인정해 latest를 발행할 수 있다. 같은 세대의 복구 근거에 수식/비관리 데이터가 있으면 변경 없이 중단; 과거 무관 행에는 손대지 말 것. 기존 latest에 대한 history 대조도 같은 원칙. 문자열 키 비교의 타입 정규화는 허용된 날짜/기존 타입만 명시.
- 합성 시험: 정상 g1→L열 메모/H열 수정→g2, 동일 B/C의 비정상 행/순위·빈 행 사이 추가 값, history 기대값과 같은 표시값 수식으로 복구 시도, 정상 관리 행/후보 없음/Date 정규화 회귀. 기존 legacy와 사용자 데이터 보존 증명. 실제 원본 확인 및 관리 영역 승인 없이 운영 적용 금지.

## 시험/권한/후속
클로 보고: 29/29 관련 시험, 전체 2526 중 pass2522/fail2/skip2, 비밀값0. 보호 목록 실패 2건은 클로의 main 동일 재현 보고이며 최종 통합 전 해결 필수. 지피는 코드와 시험 원문 정적 검토만 수행했고 독립 실행·실제 GAS/시트/트리거·모바일 검증을 하지 않았다. 화면 코드 변경 없음. R4~R5를 P2 한 단위에 모아서 다음 READY_FOR_REVIEW로 보고. 보호 핀 최종 갱신 보류. P1 합성 승인 범위 및 생산 연결 전 조건 유지.
P2→P3 DART→P4 SEC→fin-wire 최종→fx-alpha→price-verify→risk-guard→bench-reason→valuation-v1 순서 유지. Aladdin/Domino 및 사이클/패턴 설계는 선행 CR 우선으로 신규 지시하지 않음. 기존 400종목/자동매매 설계 중복 지시 없음. 개인용 HAS 최우선, NVDA wait 및 엄격 데이터 계약 승인 전 합의 발행 비활성. 주말 종목 점검 없음. main 병합/운영 배포/GAS·실제 시트 변경/실제 키·API/비용·클라우드/투자기록·백업 변경/자동매매 금지.
