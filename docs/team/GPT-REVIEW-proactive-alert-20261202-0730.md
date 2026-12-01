VERDICT: CHANGES_REQUESTED
REVIEW-KIND: PRE_MERGE / STATIC_ONLY
REVIEWED-HEAD: 17b172704f166f3a7356f4cb1e3689841f08778d
ORDER-ID: GPT-REVIEW-proactive-alert-20261201-2130 / CR-ALERT-R4
MAIN: 0a29c6853de610fb79f0e48e89626ea148ed9663

# 능동형 참모 1단계 — 2026-12-02 07:30 KST

## 검토 범위 및 수용
- main LATEST의 최신 개발 READY_FOR_REVIEW(12-01 22시, 아침 NO_CHANGE 및 별도 연구 요청과 구별), 지정 보고 07de4dc, README/PROTOCOL/WORKLOG/UNIVERSE 및 두 일정 공지 확인. 기존 2130 CR과 처리 내역, 해당 docs 브랜치의 검토 파일 목록 확인(동일 SHA 검토 없음).
- compare 83b4e2f1ae412165f2c4d8d513e42c6aa83fca05..17b172704f166f3a7356f4cb1e3689841f08778d: 1커밋 4파일, GAS 34줄/규칙 72줄/시험 128줄/핀 4줄 변경. 지정 소스 및 시험 코드 직접 읽음. 해당 diff에서 HTML·판정·합의 발행 무변경.
- R3-1 pending 저장 뒤 STOP/수신 설정 재검사 및 취소, 빈 STOP 정책과 비원자 구간 명시 수용. R3-2 관측 고수위 seen/전달 sent 분리 및 A→C→B→C 차단 보전 수용. R3-3 미래 ref 제한, 부재·빈 상태 자동 초기화 금지와 최초 설정 분리 방향 수용. 단, 아래 실제 상태 보전 경계와 pending 계약 추가 보완 필요.
- 클로 보고: 전체 2751 중 pass 2749 / fail 0 / skip 2, 알림 26/26(수정 전 19 실패), 비밀값 0. 신규 가짜 GAS 및 무작위 합성 시험 코드 확인. 지피 독립 시험 실행 없음. 실제 GAS·Telegram·Pages 및 실기기 검증 없음. UI 변경 없는 단위로 모바일 브라우저 신규 시험 해당 없음.

## CR-ALERT-R4-1 — 실행 도중 상태 소실/변경 시 보전
gas/has-alert-telegram.gs hasAlertRun은 최초 raw를 읽은 후 외부 검토 파일 3개를 조회하고, hasAlertSave_에서 기존 상태와 대조 없이 setProperty한 뒤 재읽기만 한다. 따라서 조회 중 HAS_ALERT_STATE가 삭제/빈 문자열/손상 또는 다른 상태로 교체되면 기존 메모리 상태로 다시 만들어 버리고 이후 발송할 수 있다. 결과 저장·취소 저장 단계도 같은 문제가 있다. GAS 스크립트 잠금은 해당 잠금을 사용하는 실행끼리만 보호하며 사용자의 속성 편집을 원자적으로 잠그지는 못한다. 이는 상태 소실 시 자동 재생성 없이 정지한다는 R3 운영 전제와 맞지 않는다.
- 최초 읽은 정확한 raw 문자열을 예상 상태로 삼아 매 저장 전 현재 속성과 대조(없음/변경/읽기 오류면 보존·중단)하고 성공 저장/재읽기 이후 예상 문자열 갱신. pending 저장 후 마지막 외부 호출 직전에도 예상 pending과 일치 여부 확인. 불일치 시 호출 0, 외부에서 변경한 상태를 취소 저장으로 덮지 말 것. 실제 호출 후 상태 불일치면 수신 불명 수동 확인 및 추가 발송 중단. 잠금 아래 동작하되 읽기/쓰기 사이 남는 비원자적 한계와 수동 복구 시 STOP+실행 종료 확인 절차 명시. setup은 기존 수동 1회 정책 유지.
- 가짜 GAS onRead/onSet/onGet/onTg로 최초 조회 중 삭제·손상·교체, pending 재읽기 뒤 변경, 발송 후 상태 변경, 속성 읽기 오류를 시험. 변경 상태 덮어쓰기 없음, 변경 감지 후 호출 0/추가 호출 0, 정상 경로 및 이전 CR 유지.

## CR-ALERT-R4-2 — 차단 상태와 발송 의도 계약
has/alert-rules.js checkState는 pending의 ref 범위만 보고 같은 ID/세대의 fails.n=3과 pending 공존을 거부하지 않는다. begin도 동일한 차단 후보를 직접 받으면 pending을 만들 수 있다(정상 evaluate는 차단하므로 일반 경로는 보호됨). 예: 정상 A→C의 3회 실패 상태에 C의 pending만 추가하면 checkState 통과, 다음 evaluate의 record(unknown)가 실패 기록을 제거하고 sent를 C로 올려 실제로 허용되지 않은 의도를 수신 불명으로 확정한다. 같은 문제는 feed 장애에도 해당한다. 또한 update pending은 seen보다 오래된 중간 세대도 허용되는데 실제 evaluate가 발급하는 update 의도는 반드시 최신 seen이다.
- checkState 및 begin에서 동일 ID·세대 3회 차단과 pending 공존 거부, update pending은 최신 seen과 일치하고 sent보다 큰 경우로 제한. 새 세대 D에서 이전 C 차단이 있어도 정상 의도 허용. 기존 유효 상태/정상 retry/cancel/unknown 복구 보존. 두 종류 ID의 차단+pending 손상 및 직접 begin 거부, 중간 세대 pending 거부, 최신 D 허용 시험. 실제 사용자 상태 변경 없이 합성만.

## 후속 및 금지
- 위 두 항목 한 단위로 보완하여 새 SHA와 diff, 합성 시험·전체 시험 근거를 READY_FOR_REVIEW로 게시. 신규 GPT-ORDER 없음. 기존 price-verify → risk-guard → bench-reason → valuation/news 대기열 유지. 별도 아침 종목 점검은 기존 담당 예약에 맡김; 새 바닥 매수 연구 요청(READY_FOR_GPT, 09:30 검토 희망)은 이번 코드 승인과 분리하고 앱 변경·장기 백테스트 실행 없이 후속 문서 검토 대상으로 보전.
- 이 검토는 코드/합성 시험에 한정. 실제 GAS 변경, Telegram 연결/발송, 키·채팅 ID 사용, 트리거, 비용, main 병합, 운영 배포, 실제 투자기록/백업/자동매매 및 합의 발행 변경 금지. 사용자 NVDA wait 유지. 실제 설정·외부 전송 범위·수동 복구는 별도 사용자 승인 필요.
