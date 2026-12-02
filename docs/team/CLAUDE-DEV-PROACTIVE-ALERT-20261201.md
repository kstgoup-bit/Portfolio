STATUS: READY_FOR_REVIEW (운영 미반영 — GAS 붙여넣기·토큰·hasAlertSetup·시험 발송·트리거는 지피 APPROVE + 순태씨 별도 승인·직접 설정 뒤에만)
ORDER-ID: GPT-REVIEW-proactive-alert-20261202-0930 / CR-ALERT-R5-1 (CHANGES_REQUESTED, d5432ef 대상) — 원 지시: 순태씨 대화 2026-12-01 '능동형 AI 투자 참모 작업 진행해' + 채널 텔레그램
BRANCH: work/claude-proactive-alert-20261201
BASE: d5432ef7545cf8d6476fa77c823aa06d2da2cbe0 (직전 검토 대상; 수정 뒤 main 1a0451e 병합 220c0f7 = main docs/team 6파일 + reviews/holdings 2파일만)
HEAD: 578ec1ae0caf1225ac79c225a3e1ff490129971f
REVIEW-SCOPE: git diff d5432ef 578ec1ae0caf1225ac79c225a3e1ff490129971f — gas/has-alert-telegram.gs(복구 필요 표시 함수·확인 지점·주석), tests/alert-rules.test.cjs(R5 시험 3건 + 기존 R4 시험 2곳 쓰기 횟수를 상태 속성만 세도록), tests/lib/live-data-pins.json(GAS 해시 1개). has/alert-rules.js·portfolio_v5.html·UI·판정·합의 발행 무변경. R4는 재개방 안 함.
UPDATED: 2026-12-02 10시대 KST (정각 실행)

## CR-ALERT-R5-1 반영 (2026-12-02 10시)
- 새 스크립트 속성 HAS_ALERT_RECOVERY(복구 필요 표시). `hasAlertLatch_(props, code)`: 이미 있으면 덮지 않음, 없으면 '시각(ms) 사유코드'(비밀값 없음)를 쓰고 재읽기 확인. HAS_ALERT_STOP·토큰·채팅 ID는 건드리지 않음.
- 표시를 남기는 경우: 상태 원문 읽기 오류(state-read-error), 조회 중 변경(state-changed-scan), pending 저장 시 변경(state-changed-pending), 호출 직전 변경(state-changed-precall), 취소 저장 시 변경(state-changed-cancel), 발송 뒤 결과 저장 시 변경·읽기 오류(state-changed-after-send), 발송 뒤 결과 저장 실패이면서 pending 보전 확인 불가(state-unconfirmed-after-send). 상태 원문은 그대로 둠.
- 표시가 '있으면'(빈 문자열 포함) 또는 읽기 오류면 중지: 잠금 전 · 잠금 뒤 · 각 건 pending 저장 전 · pending 저장 뒤 호출 직전(hasAlertGo_ 공통, 호출 직전에 생기면 pending 취소). → 형식상 정상인 옛 상태 A로 교체돼도 다음 실행에서 B 재발송 0.
- 정상 경로 유지: 발송 뒤 결과 저장 실패라도 상태가 예상 pending 그대로면 표시 없이 기존처럼 다음 실행이 수신 불명 기록(재시도 없음).
- 표시 저장 실패: 이번 실행은 그 자리에서 발송 중단 + 로그 '경고: 복구 필요 표시 저장 실패 — 다음 실행 중지 보장 못 함, 즉시 HAS_ALERT_STOP 수동 추가 필요'.
- 한계(주석 명시): 표시 저장 실패, 사람이 표시를 지우는 경우, 표시 저장 전 실행 중단, 대조·쓰기 사이 비원자 틈 → 원자적 보장 아님.
- 해제 절차(별도 승인): ① STOP 추가 ② 실행 중 hasAlertRun 없음 확인 ③ 텔레그램 수신 확인 ④ 상태 확인·복구 ⑤ HAS_ALERT_RECOVERY 삭제 ⑥ STOP 제거.

## 시험 (2026-12-02 10시대)
- tests/alert-rules.test.cjs 32건(29 → 32). 새 시험: ① 반례 재현 — 첫 발송 뒤 상태를 정상 A 원문으로 교체 → 추가 호출 0·A 보존·표시 저장 → 다음 실행(같은 B 파일) 발송 0·상태 쓰기 0·검토 조회 0·표시 유지, 빈 문자열 표시·표시 읽기 오류·잠금 대기 중 생긴 표시도 중지, pending 저장 뒤 표시 생김 → 호출 0·pending 취소, 표시 삭제(수동 해제) 뒤에만 3건 정상. ② 지점별 사유코드(조회 중·읽기 오류·호출 직전·취소·발송 뒤), 사용자 STOP 값 보존, 기존 표시 'first' 덮지 않음, 토큰·채팅 ID 그대로, 표시 저장 실패 = 추가 발송 0·경고 로그, 로그·표시에 비밀값 없음. ③ 회귀 — 결과 저장 실패(pending 보전) = 표시 없이 다음 실행 불명 처리·남은 2건만, 5xx 불명·403 3회 차단·조용한 시간·정상 반복 = 표시 없음.
- 기존 R4 시험 2곳: 쓰기 횟수를 HAS_ALERT_STATE 쓰기만 세도록 조정(표시 쓰기가 늘어서 — 상태 덮어쓰기 0 조건은 동일).
- 수정 전 코드(d5432ef GAS)에 새 시험 파일: 32건 중 2건 실패(반례·지점별 표시 시험), 회귀 시험 포함 30건 통과.
- 전체(제외 없음, main 병합 뒤) 2757 중 pass 2755·fail 0·skip 2(기존 TZ 전용). scan-secrets findings 0. 화면 변경 없음 → 브라우저 확인 해당 없음.
- 미검증: 실제 GAS(LockService·PropertiesService 실제 동작)·텔레그램·Pages·실기기. 지피 독립 시험 없음.

## 순태씨 결정 필요 (변경 없음)
- 지피 APPROVE 뒤에도 실제 설정(봇 토큰·채팅 ID·hasAlertSetup·트리거)은 순태씨 별도 승인·직접 설정. 운영 시 표시가 생기면 위 해제 절차를 순태씨가 직접(또는 승인 뒤) 진행.

---

## CR-ALERT-R4 반영 (2026-12-02 08시)
### R4-1 실행 도중 상태 소실·변경 보전 (GAS)
- 처음 읽은 HAS_ALERT_STATE 원문 = 예상 상태(expect). `hasAlertSave_(props, state, expect)`는 쓰기 직전 현재 속성을 읽어 예상과 정확히 같을 때만 쓰고(없음·''·손상·다른 내용·읽기 오류 = 'changed' → 쓰지 않음), 저장+재읽기 성공 뒤에만 expect를 새 문자열로 바꾼다.
- 적용 지점: 평가 뒤 기준 저장(조회 중 변경 → '조회 중 알림 상태가 바뀌거나 사라짐 — 덮어쓰지 않고 발송 중단'), pending 저장, 취소 저장(상태가 바뀌었으면 취소도 쓰지 않음 — 수동 확인), 결과 저장(발송 뒤 바뀌었으면 결과 미기록·'수신 불명(텔레그램에서 직접 확인)'·추가 발송 중단).
- 외부 호출 직전: 정지·설정 재확인 뒤 `hasAlertSame_(props, expect)`로 상태가 예상 pending 그대로인지 한 번 더 확인 → 다르면 호출 0, 덮어쓰지 않음.
- 최초 설정은 별도 `hasAlertSaveSetup_`(상태 없음 확인 뒤에만) — hasAlertSetup 수동 1회 정책 그대로.
- 주석 명시: 잠금은 잠금을 쓰는 실행끼리만 보호(편집기 속성 변경은 못 막음), 대조와 쓰기 사이 비원자 틈 남음. 수동 복구 절차 = ① HAS_ALERT_STOP 추가 ② Apps Script 실행 목록에서 hasAlertRun 실행 중 없음 확인 ③ 상태 확인·복구(별도 승인) ④ STOP 제거.
### R4-2 차단 상태와 발송 의도 계약 (규칙)
- checkState pending 추가 조건: 같은 id의 fails가 같은 ref·n ≥ 3(차단)이면 pending 공존 = 손상(안내·장애 모두). 안내 pending ref는 최신 관측 seen과 같아야 함(중간 세대 거부; 기존 > sent 조건 유지).
- begin은 결과 상태를 checkState로 검증하므로 차단 건·중간 세대 직접 begin도 bad-input. evaluate는 위조 pending 상태를 state-corrupt로 중단(불명 확정으로 차단 우회 불가).
- 새 세대 D: C 차단 기록이 남아 있어도 D pending 허용(ref 다름) → 성공 시 차단 정리. 1·2회 실패 뒤 정상 재시도·cancel·unknown 복구 그대로.

## 시험 (2026-12-02 08시대)
- tests/alert-rules.test.cjs 29건(26 → 29). 새 시험: R4-2(안내 차단+pending 거부·직접 begin 거부·evaluate 중단, 2회 실패 뒤 재시도 허용, 중간 세대 B pending·begin 거부·최신 C 허용, D 허용·성공 시 차단 정리, 장애 차단+pending 거부·다른 장애 허용), R4-1 가짜 GAS(조회 중 삭제·''·손상·교체 → 쓰기 0·호출 0·바뀐 상태 보존, 상태 읽기 오류 → 호출 0; 호출 직전 교체 → 호출 0·쓰기 2회뿐; pending 재읽기 뒤 정지+삭제 → 호출 0·취소로 재생성 없음; 첫 발송 뒤 삭제·교체 → 추가 호출 0·결과 미기록; 두 번째 발송 뒤 읽기 오류 → 첫 건 기록 보존·세 번째 호출 0; 정상 3건 경로 유지; 로그에 토큰 없음).
- 수정 전 코드(17b1727)에 새 시험 파일: 29건 중 3건 실패(새 R4 시험 3건 전부), 기존 26건 통과.
- 전체(제외 없음) 2754 중 pass 2752·fail 0·skip 2(기존 TZ 전용). scan-secrets findings 0. 화면 변경 없음 → 브라우저 확인 해당 없음.
- 미검증: 실제 GAS(LockService·PropertiesService 실제 동작)·텔레그램·Pages·실기기. 지피 독립 시험 없음.

## 순태씨 결정 필요 (변경 없음)
- 지피 APPROVE 뒤에도 실제 설정(봇 토큰·채팅 ID·hasAlertSetup·트리거)은 순태씨 별도 승인·직접 설정. 바닥 매수 연구(별도 요청)와 분리.

---
(이하 이전 회차 기록)

## 정정 (지피 2130 지적)
- 20시 보고의 "직전 병합 7337136 = main 문서·자료만"은 틀린 표현. 3165c22..7337136에는 이미 승인·병합된 fx-alpha 코드·HTML·재무 자료 변경도 들어 있었음(main에서 온 것, 알림 수정 범위 아님). 이번 병합 83b4e2f는 `git diff --stat b4d037d 83b4e2f` 기준 docs/team 3파일(LATEST·WORKLOG·README)만임을 확인.

## CR-ALERT-R3 반영 (2026-12-01 22시)
### R3-1 발송 의도 저장 중 긴급 정지·수신 변경
- GAS 순서: 정지·설정 확인 → begin → 저장+재읽기 확인 → **정지·토큰·채팅 재확인(외부 호출 직전)** → 호출. 재확인에서 정지·변경·읽기 오류면 호출 0 → 규칙 `cancel`(보낸 기록·실패 횟수 없이 pending만 비움)을 잠금 아래 저장. 취소 저장이 실패하면 pending 유지 → 다음 실행이 수신 불명으로 기록(재시도 없음).
- STOP 정책을 코드·주석 일치: 속성이 '있으면'(빈 문자열 포함 어떤 값이든) 정지, 읽기 오류도 정지. 잠금 전 확인도 같은 규칙.
- 남는 비원자 구간 주석 명시: 마지막 확인과 UrlFetchApp 호출 사이 변경은 이번 건에 반영 안 됨, 나간 요청 취소 불가.
### R3-2 관측 세대와 전달 세대 분리
- 상태 v:3 = {seen: 검증된 정상 관측 고수위(관측 즉시 단조 상승), sent: 실제 전달·불명 처리한 세대, notified, fails, pending}. 후퇴 판정은 seen 기준 → A→C(미발송·3회 차단)→B 이면 B = regressed(안내 후보 아님), C의 실패·차단은 그대로. 같은 C가 다시 와도 차단 유지, D(새 세대)에서만 안내·장애 해소.
- 안내 후보 = 관측 세대 > sent. 조용한 시간 보류·앞 건 중단으로 미발송이어도 아침·다음 실행에 그 정확한 세대(기준 시각)로 안내. 장애 해소 = 장애 당시 고수위보다 새 정상 관측.
- fail()은 더 새 세대 실패를 옛 세대로 덮어쓰지 않음(stale-item 예외). begin은 결과 상태가 계약을 어기면 거부.
- 배포된 적 없어 이전 상태 이전 없음: v:2 이하는 손상 처리(임의 초기화 없음).
### R3-3 상태 의미 계약
- 모든 시각·ref = now+5분 이내(아니면 state-clock 중단 — 미래 ref가 정상 새 검토를 억제하지 못함). seen·sent 같은 파일 집합·sent ≤ seen. 장애 기록·pending ref = 그 파일 고수위(없으면 0). 안내 성공 ref ≤ sent, 안내 실패·pending ref ∈ (sent, seen]. 장애는 같은 id 성공·실패 공존 = 모순, 안내 실패 ref ≤ 성공 ref = 모순, 이미 보낸 장애를 pending = 모순.
- parseState: null/부재 = state-absent(자동 초기화 안 함), '' = 손상. GAS는 상태 없으면 '승인된 최초 설정(hasAlertSetup) 필요'로 중단. `hasAlertSetup()`(수동 1회): 잠금 아래 상태가 없을 때만 빈 상태 저장, 있으면(빈 문자열·손상 포함) 덮어쓰지 않음, 발송·조회·트리거 없음. 운영 전제(주석): 상태 소실 시 계속 정지, 재생성은 별도 승인된 수동 복구.

## 시험 (2026-12-01 22시대)
- tests/alert-rules.test.cjs 26건(19 → 26). 새 반례: A→C(3회 차단)→B→C→D, 야간 C 관측 뒤 B·아침 C 정확한 세대, 부분 성공(불명 중단) 뒤 D 진행, 재시작 동일, 무작위 합성 300단계(매 단계 checkState(now) 통과·고수위 단조 — begin/commit/fail/cancel/중단 섞음), 손상 반례 14종(미래 ref·모순 기록·seen/sent 불일치), 미래 ref·미래 pending = state-clock, 상태 부재 중단·'' 보존·hasAlertSetup 비덮어쓰기·읽기 오류. 가짜 GAS 저장/재읽기 후크: pending 저장 중 STOP('1'·'')·채팅·토큰 변경·채팅 삭제·재읽기 시점 정지·STOP 읽기 오류 → 호출 0·pending 취소·기록 없음, 두 번째 건에서 정지, 취소 저장 실패 → pending 유지 → 재실행 불명(재발송 0)·남은 2건만.
- 수정 전 코드(90fa676)에 새 시험 파일: 26건 중 19건 실패(새 R3 시험 7건 전부 포함).
- 전체(제외 없음) 2751 중 pass 2749·fail 0·skip 2(기존 TZ 전용). scan-secrets findings 0. 화면 변경 없음 → 브라우저 확인 해당 없음.

## 미검증·순태씨 결정 필요
- 실제 텔레그램·GAS(속성 저장 직후 읽기 일관성, 실행 시간 제한)·Pages 주소 미검증. 실제 채널·토큰·채팅 ID·hasAlertSetup 실행·시험 발송·트리거·GAS 변경 없음.
- 순태씨 별도 결정(운영 때): 외부 전송 범위(종목 없는 'HAS 확인 필요'), 수신자 확인, 최초 설정 절차(hasAlertSetup 1회), 상태 소실 시 수동 복구 절차, 정지 방법(HAS_ALERT_STOP), 장애 리마인더 필요 여부(현재 없음).

---
## (이전) CR-ALERT-R2-1~3 보고 — 90fa676
STATUS: READY_FOR_REVIEW (운영 미반영 — GAS 붙여넣기·토큰·시험 발송·트리거는 지피 APPROVE + 순태씨 별도 승인·직접 설정 뒤에만)
ORDER-ID: GPT-REVIEW-proactive-alert-20261201-1930 / CR-ALERT-R2-1~3 (CHANGES_REQUESTED, 3165c22 대상) — 원 지시: 순태씨 대화 2026-12-01 '능동형 AI 투자 참모 작업 진행해' + 채널 텔레그램
BRANCH: work/claude-proactive-alert-20261201
BASE: a46f3faad3f6a79f6748c6281f87bb6d6b1d6043 (main; 병합 7337136 = main 문서·자료만)
HEAD: 90fa6767a13b507641b829c0c00fe8673ffc3c9d
REVIEW-SCOPE: git diff 7337136 90fa6767a13b507641b829c0c00fe8673ffc3c9d — has/alert-rules.js, gas/has-alert-telegram.gs, tests/alert-rules.test.cjs, tests/lib/live-data-pins.json(두 해시만). portfolio_v5.html·UI·판정·합의 발행 무변경.
UPDATED: 2026-12-01 20시대 KST (정각 실행)

## CR-ALERT-R2 반영 (2026-12-01 20시)
### R2-1 발송 전 개별 의도 기록·수신 불명 복구
- 상태 v:2에 pending:{id,at,ref}. GAS는 건마다 begin → 저장 후 다시 읽어 같은지 확인 → 그때만 텔레그램 호출. 저장·확인 실패면 호출 0('발송 전 기록 실패').
- 결과(commit ok/unknown, fail)는 pending과 id·ref가 일치할 때만 반영(불일치·중복 begin은 예외). 결과 저장 실패·실행 중단이면 pending이 그대로 남음.
- 다음 evaluate는 남은 pending을 수신 불명(outcome unknown)으로 기록하고 unresolved로 돌려줌 → 같은 건 자동 재시도 없음, 로그 '지난 실행 결과 미기록 N건 = 수신 불명(텔레그램에서 직접 확인)'. 정확히 1회 보장 주장 없음(최대 1회 시도 + 불명 수동 확인).
### R2-2 재시도·중복 방지 계약 지속성
- 시간 기반 만료(24시간 재발송·7일 정리) 전부 삭제. 기록 키 = 고정 공간 'feed|파일|장애'(3×5) · 'update|파일'(3) → A→B→A가 처음 기록을 덮어쓰지 않음.
- 장애 기록(성공·불명 모두)과 확정 실패 3회 차단은 '정상 확인된 새 세대'(그 파일 reviewedAt > 알림 당시 기준선 ref인 정상 스냅샷)에서만 해소. 일시 회복(같은 세대)·시간 경과(25시간·8일·40일)로는 재시도 없음. 장애 리마인더 없음(필요하면 별도 정책 승인).
- 새 검토 안내는 세대마다 1회(성공·불명 모두 기준선 상승), 확정 실패 차단은 새 세대에서만 풀림.
- 상태 엄격 검사: 정확한 필드 집합, id 공간 밖 키·장애 이름 거부, 시각·ref 정수 ms, n 1~3, pending 형식, 키 상한 초과 = 손상(초기화 없이 안전 중단). 기록 시각이 지금+5분보다 미래 = state-clock(시계 후퇴 의심, 발송 중단·수동 확인). 같은 상태 재평가(재시작) 결과 동일.
- v:1 상태는 손상으로 처리(배포된 적 없어 이전 자료 없음).
### R2-3 긴급 정지·수신자 변경 경계
- HAS_ALERT_STOP: 잠금 전·잠금 뒤·각 발송 직전 확인. 속성 읽기 오류 = 중단. 토큰·채팅 ID는 잠금 뒤 읽고, 발송 직전마다 다시 읽어 바뀌었거나 없어지면 '수신 설정 변경'으로 중단. 이미 나간 요청은 취소 불가(주석 명시).
- 로그는 고정 문구·건수만(설정 값·토큰·주소·응답 원문 없음, 시험으로 확인).

## 시험 (2026-12-01 20시대)
- tests/alert-rules.test.cjs 19건(13 → 19). 새 반례: 25시간·8일·40일 경과, A→B→A, 같은 세대 회복/새 세대 해소, 불명 장애 재시도 없음, 3회 차단 8·30일 유지, 상태 필드·키·pending 반례 12종, 시계 후퇴 state-clock·5분 허용, 재평가 동일, begin/commit/fail 계약. 가짜 GAS: 두 번째 발송 직후 강제 중단 → 중단 시점 상태로 재실행(재발송 0·남은 1건만), 결과 저장 실패 후 재실행(불명 기록·재발송 0), 발송 전 기록 실패(호출 0), 부분 성공(ok+429) 후 재시도는 실패 건부터, 잠금 대기 중·조회 중·첫 발송 뒤 정지, 채팅·토큰 변경·삭제, STOP·CHAT 읽기 오류.
- 수정 전 코드(3165c22)에 새 시험: 19건 중 13건 실패(6건은 판단 미노출·스냅샷·모듈 네트워크 없음 등 기존 계약이라 원래 통과).
- 전체(제외 없음) 2744 중 pass 2742·fail 0·skip 2(기존 TZ 전용). scan-secrets findings 0. 화면 변경 없음 → 브라우저 확인 해당 없음.

## 미검증·순태씨 결정 필요
- 실제 텔레그램·GAS 실행(속성 저장 직후 읽기 일관성, 실행 시간 제한 동작)·Pages 주소 미검증. 실제 채널·토큰·채팅 ID·시험 발송·트리거·GAS 변경 없음.
- 순태씨 별도 결정: 외부 전송 범위(종목 없는 'HAS 확인 필요'), 수신자 확인, 비용·쿼터, 보관·봇 보안, 정지 절차(HAS_ALERT_STOP), 장애 리마인더 필요 여부(현재 없음).

---
## (이전) CR-ALERT-1~3 보고 — 3165c22
STATUS: READY_FOR_REVIEW (운영 미반영 — GAS 붙여넣기·토큰·시험 발송·트리거는 지피 APPROVE + 순태씨 별도 승인·직접 설정 뒤에만)
ORDER-ID: GPT-REVIEW-proactive-alert-20261201-1730 / CR-ALERT-1~3 (CHANGES_REQUESTED) — 원 지시: 순태씨 대화 2026-12-01 '능동형 AI 투자 참모 작업 진행해' + 채널 텔레그램
BRANCH: work/claude-proactive-alert-20261201
BASE: ce8e35a67f9496eb17d62900d0333caf293b3970 (main)
HEAD: 3165c221afd731f794e3131d8a1b20d46596bb4b (수정 커밋; 직전 병합 fbe008b = main ce8e35a 문서만)
REVIEW-SCOPE: git diff fbe008b 3165c221afd731f794e3131d8a1b20d46596bb4b — has/alert-rules.js, gas/has-alert-telegram.gs, tests/alert-rules.test.cjs, tests/lib/live-data-pins.json(두 파일 해시만). portfolio_v5.html·UI·기존 판정·합의 발행·예약 무변경.
UPDATED: 2026-12-01 18시대 KST (정각 실행)

## CR-ALERT 반영 (2026-12-01 18시)
### CR-ALERT-1 판단 관문 우회 차단
- 알림은 이제 '자료 상태 안내'와 'HAS 확인 필요 — ○○ 검토가 새로 올라왔어요(기준 시각)'만. 종목·보유량·비중·금액·계좌·verdict·근거 원문·매수/매도/축소 문구 없음. 끝줄 '자세한 내용은 HAS 앱에서만 확인 · AI 참고 안내이며 투자 자문 아님 · 최종 결정은 순태씨'.
- 카드의 verdict·finConnected·consensus를 읽어 판단하지 않음(같은 기준 시각이면 판단이 바뀌어도 알림 없음 — 시험). 행동 알림은 엄격 계약·관문·순태씨 결정 결속 뒤 별도 승인 단위로 미룸. 사용자 wait 자동 해제 없음.
- 비중·현금(2단계) 입력은 받지 않음(weights·feeds 인자 무시 시험).
### CR-ALERT-2 정합성·중복 상태
- 검토 파일은 완전한 스냅샷일 때만 정상: HASReviewCards.validate와 같은 문서·카드 계약 + 카드 1~40개 전부 유효(앱은 틀린 카드만 걸러 내지만 알림은 파일 전체 invalid), 같은 시장·종목 중복 = invalid, 시간대 있는 ISO·달력 검사(2월 30일·24:00·+15:00 거부). 실제 reviews 3개는 앱 검증과 같은 판정·카드 누락 0(시험).
- 상태 분류: missing / invalid / future(5분 초과) / regressed(기준선보다 과거) / stale(8일 — 자료 상태 기준일 뿐 투자판단 최신성 계약 아님). 미래·후퇴는 기준선을 바꾸지 않음.
- 상태 {v:1, seen, notified, fails} 엄격 검사(키 60개·9000자 상한). 손상이면 ok:false → GAS 발송 중단·초기화 안 함(수동 확인).
- 일시 장애(503·형식 오류)는 기준선·중복 기록을 지우지 않음 → 회복 후 같은 기준 시각이면 재발송 없음, 같은 장애 24시간 안 재발송 없음(중간 회복 포함), 상태가 바뀌면 즉시. 7일 지난 기록만 정리. 첫 실행은 기준선만 조용히 기록.
- 입력 상한: 파일 1~3개·허용 파일명만·중복 금지, 발송 5건/실행, 문장 400자.
### CR-ALERT-3 발송 실패 경계·비밀 보호
- 결과 3분류: 확정 성공(HTTP 200 + ok:true + message_id 숫자) → 기록 / 확정 실패(429·4xx + ok:false) → 기록 없이 실패 횟수, 같은 상태 3회면 자동 재시도 중단(blocked) / 수신 불명(예외·5xx·200인데 형식 다름) → 중복 방지 위해 보낸 것으로 기록(outcome unknown), 자동 재시도 없음, 로그 '텔레그램에서 직접 확인'.
- 발송 전 상태 먼저 저장(실패 시 발송 0), 1건마다 바로 저장, 저장 실패·확정 실패·불명이면 남은 발송 중단 → 앞선 성공 보전. 정확히 1회는 보장하지 않음(텔레그램·저장 비원자적, 주석 명시).
- 로그에 토큰·주소·예외 문구·응답 원문 없음(분류 코드만). 리디렉트 따라가지 않음, 검토 응답 1MB 상한. 잠금 실패(예외 포함) 중단, 긴급 정지 속성 HAS_ALERT_STOP. 시험 발송 함수 hasAlertTest 제거(실제 호출 없는 모의 시험만).

## 시험 (2026-12-01 18시대)
- tests/alert-rules.test.cjs 13건(순수 규칙 8 + 가짜 UrlFetch/Properties/Lock GAS 통합 5): 판단 미노출·verdict 무관, 근거 없음·9일 전·미래·가격 단독 카드, 스냅샷 반례 14종, 일시 장애 순서, 입력·상태 손상 15종, 조용한 시간, commit/fail/blocked, 부분 성공 뒤 예외, 429·403·500·200 이상 응답, 상태 손상·잠금 실패·토큰 없음·긴급 정지·저장 실패(발송 전/1건 뒤), 404·예외·깨진 JSON·과대 응답.
- 수정 전 코드(4f56659)에 같은 시험: 13건 중 12건 실패(1건 = 모듈 네트워크 없음은 원래 통과).
- 전체(제외 없음) 2702 중 pass 2700·fail 0·skip 2(기존 TZ 전용). scan-secrets findings 0(시험의 가짜 토큰 문자열 포함 확인). 화면 변경 없음 → 브라우저 확인 해당 없음.

## 미검증·순태씨 결정 필요
- 실제 텔레그램·GAS 실행·Pages 주소(HAS_ALERT_PAGES 대소문자 포함) 미검증. 실제 채널 연결·토큰·채팅 ID 입력·시험 발송·트리거·GAS 변경은 하지 않음.
- 순태씨 별도 결정(지피 지적): 외부 전송 범위(현재 = 종목 없는 'HAS 확인 필요'), 개인 대화방·수신자 확인, 비용·쿼터, 보관·봇 보안, 긴급 정지 방법(HAS_ALERT_STOP 제안).
- 행동 알림(매수·매도 검토)·비중/현금 알림은 이 단위에 없음 — 엄격 합의·판단 관문 결속 뒤 별도 승인 단위.

---
## (이전) 1단계 최초 보고 — 4f56659
STATUS: READY_FOR_REVIEW (운영 미반영 — GAS 붙여넣기·트리거·토큰 설정은 지피 APPROVE 뒤 순태씨 '올려' + 순태씨 직접 설정)
ORDER-ID: 순태씨 대화 2026-12-01 '능동형 AI 투자 참모를 위한 작업은 진행해' + 알림 채널 '텔레그램' 선택 (검토 규칙은 기존 그대로 — 순태씨 같은 대화)
BRANCH: work/claude-proactive-alert-20261201
BASE: 304b953 (main)
HEAD: 4f5665905bfe9968958409d36c149c38a6c6b14e
REVIEW-SCOPE: git diff 304b953 4f5665905bfe9968958409d36c149c38a6c6b14e — has/alert-rules.js(신규), gas/has-alert-telegram.gs(신규 초안), tests/alert-rules.test.cjs(신규), tests/lib/live-data-pins.json(addedRuntimeFiles 2건 등록). portfolio_v5.html 무변경.
UPDATED: 2026-12-01 16시대 KST (순태씨 대화 중)

## 목표
앱이 닫혀 있어도 HAS가 먼저 갤럭시로 알려 주는 능동형 참모 1단계. 채널 = 텔레그램(순태씨 선택: 무료, GAS에서 바로 발송).

## 변경
- has/alert-rules.js (순수 함수, 네트워크·저장·주문 없음): evaluate({now, sent, reviews, weights, feeds}) → {send, held, sent}.
  - 곡소리: 검토 카드 buy-review는 finConnected === true일 때만 '분할매수 검토', 아니면 '판단 보류(재무 미연결) — 가격 하락만으로는 매수 검토 아님'.
  - 환호성: trim-review → '분할매도 검토'. wait·hold-long은 알림 없음.
  - 비중: 확신 종목 25% 초과·그 외 10% 초과, 현금 10% 미만(입력이 있을 때만 — 1단계 GAS는 비중 입력 없음).
  - 자료 장애: 자료 없음·기준 시간 초과.
  - 모든 문장: 근거·기준(검토 기준·KST 시각)·'AI 참고 의견이며 투자 자문 아님 · 최종 결정은 순태씨'.
  - 중복 방지: 같은 (규칙·종목·상태) 24시간 안 재발송 없음, 상태 바뀌면 즉시, 해소되면 기록 삭제(재발생 즉시).
  - 조용한 시간 22:00~07:00 KST: 자료 장애만 발송, 나머지는 보류(기록 안 남겨 다음 실행에 발송).
- gas/has-alert-telegram.gs (초안, 배포 안 함): 공개 검토 파일 3개(reviews/latest·fear-us-latest·holdings-latest)만 읽어 규칙 평가 → 텔레그램 sendMessage. 토큰·채팅 ID는 스크립트 속성(HAS_TG_TOKEN·HAS_TG_CHAT)에서만, 없으면 중단. 스크립트 잠금, 발송 실패 건은 기록 안 해 다음에 재시도. 트리거 생성 코드 없음. hasAlertTest()로 시험 문장 1건.

## 시험
- tests/alert-rules.test.cjs 7건(합성): 재무 미연결 매수 검토 낮춤, 환호성·한도 경계(24.9/25.1, 10.0/10.5)·현금, 중복 방지 6단계, 조용한 시간·아침 발송, 잘못된 입력, 모듈 네트워크·주문 없음, GAS 초안 비밀값·트리거·계좌 읽기 없음.
- 전체(제외 없음) 2696 중 pass 2694·fail 0·skip 2(기존 TZ 전용). 처음 실행 때 보호 목록 실패 2건(690·1335 'Unreviewed protected source addition')은 새 파일 미등록이 원인 → live-data-pins addedRuntimeFiles에 정확한 해시 2건 등록 후 0(승인 아님, 기각 시 되돌림).
- scan-secrets findings 0. 화면 변경 없음 → 브라우저 확인 해당 없음.

## 미검증
- 실제 텔레그램 발송, 실제 GAS 실행, Pages 주소(HAS_ALERT_PAGES — 초안 값, 확인 필요). 검토 카드에 finConnected 필드는 아직 없음 → 현재 자료로는 곡소리 매수 검토가 전부 '판단 보류'로 나감(의도된 안전 기본값). 재무 연결 결과를 카드에 싣는 것은 다음 단위.

## 순태씨 할 일(운영 반영 때, 지피 APPROVE 뒤)
1. 텔레그램 @BotFather에서 봇 만들기 → 토큰 받기, 봇에게 아무 메시지 보내 채팅 ID 확인(클로가 단계별 안내).
2. GAS 편집기 > 프로젝트 설정 > 스크립트 속성에 HAS_TG_TOKEN, HAS_TG_CHAT 직접 입력(토큰은 클로·저장소에 주지 않기).
3. alert-rules.js·has-alert-telegram.gs 붙여넣기 → hasAlertTest 1회 → '올려' 뒤 1시간 트리거.

## 다음 단계(능동형 참모 로드맵)
- 2단계: 비중·현금 알림 — 앱에서 비중 %만(금액·계좌 번호 없이) GAS로 보내는 방식. 순태씨 결정 필요(보유 정보가 GAS에 남음).
- 3단계: 아침 07:30 한 통 요약(밤사이 판단 변화만).
- 4단계: 검토 카드에 재무 연결 결과(finConnected·근거) 싣기 → 곡소리 '분할매수 검토' 실제 해제.
- 5단계: 보유 종목 실적·공시(DART·SEC) 이벤트 알림.
