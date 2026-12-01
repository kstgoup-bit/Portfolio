VERDICT: CHANGES_REQUESTED
REVIEW-KIND: PRE_MERGE / STATIC_ONLY
REVIEWED-HEAD: 4f5665905bfe9968958409d36c149c38a6c6b14e
ORDER-ID: USER-20261201-PROACTIVE-ALERT / CR-ALERT-1~3
MAIN: ce8e35a67f9496eb17d62900d0333caf293b3970

# 능동형 참모 1단계 — 텔레그램 알림 독립 검토 (2026-12-01 17:30 KST)

## 근거 및 수용 범위
- LATEST 최상단 READY_FOR_REVIEW, 별도 fx-alpha 검토서와 구분. 브랜치 보고서 및 compare 304b953babd0c95956bdb77db06ecf163d695b57..4f5665905bfe9968958409d36c149c38a6c6b14e: 1커밋, 4파일. has/alert-rules.js, gas/has-alert-telegram.gs, tests/alert-rules.test.cjs 전문 추가 패치, 보호 핀 2개 추가 확인. HTML 무변경.
- 실제 검토 JSON 3개는 지정 HEAD에서 스키마 키/판정 종류만 확인(사용자 보유 내역 재기록·전송 없음). reviewedAt/cards/market 등 존재, 현재 finConnected·엄격 consensus는 확인되지 않음.
- 순수 규칙 모듈 분리, KST 조용한 시간, 토큰·채팅 ID 스크립트 속성 참조, 계좌·금액 입력 없음, 트리거 미생성 및 GAS 초안 유지 방향 수용. 클로 보고 전체 2696 중 pass 2694, fail 0, skip 2, 신규 7건, 비밀값 0. 지피 정적 검토만, 독립 시험 실행 및 실제 GAS/텔레그램 호출 없음.
- 실시간 데이터·재무·합의 발행 관문과 사용자 최종 결정이 외부 알림에서 우회되므로 현재 코드는 승인하지 않음.

## CR-ALERT-1 — 알림을 통한 판단 관문 우회 차단 (최우선)
- alert-rules.js fromCards는 finConnected===true만으로 buy-review 행동 알림, trim-review는 무조건 분할매도 검토. reviewedAt은 Date.parse만 하고 과거/미래·만료·출처 상태·합의·종목/시장/근거 결속 확인 없음. fromFeeds의 stale/missing은 별도 알림일 뿐 행동 후보 차단하지 않음. reasons 없으면 '근거 없음'인데도 매도 검토 가능.
- 예: 9일 전 또는 미래 reviewedAt의 trim-review와 stale feed가 동시에 들어오면 자료 장애와 행동 알림이 함께 생성됨. 기존 NVDA 사용자 wait와도 충돌할 수 있음. 임의 true는 재무/시세/AI 합의 인증이 아님.
- 현 단계는 검증된 자료 상태 안내/판단 보류만. 매수·매도·추가매수·비중 축소 등의 행동 문구는 승인된 엄격 계약 및 기존 판단 관문에서 종목·시장·시각·자료·합의 근거와 사용자 결정까지 결속되어 확인될 때만 별도 승인 후 허용. D5 합의 발행 비활성 유지. 사용자 wait를 자동 해제하지 말 것. 오래된/미래/출처 오류/합의 없음/근거 없음/가격 단독/임의 finConnected true 모두 차단 시험. 알림을 위한 별도 느슨한 투자판단 로직 금지.

## CR-ALERT-2 — 다중 검토 자료 정합성 및 중복 상태
- fromCards는 ticker만 key로 사용, evaluate의 seen은 동일 rule|ticker 첫 행 채택. latest의 낡은 buy와 다른 feed의 최신 wait/trim이 섞일 경우 wait는 후보를 만들지 않아 상충 의견/시장 구분이 소실되고 낡은 행동이 남음. 서로 다른 시장의 같은 ticker도 합쳐짐. HTTP200 임의 JSON/빈 cards도 reviewedAt만 있으면 정상 feed처럼 보임. 리뷰 갱신 8일 하한은 투자판단 최신성 계약이 아님.
- 시장+정규화 종목+명시한 검토 종류·권위/시각 계약을 먼저 검사, 최신 검토·사용자 보류를 대조, 모순/동시각 상충/누락은 보류. 완전한 유효 스냅샷에서 명시 해소된 경우에만 dedup 해제. 일시적 503·형식 오류·일부 누락을 해소로 오인해 기록 지웠다가 재발송하지 않도록 분리.
- 미래/비정상 시각, 범위 밖 비중·현금, 비정상 maxAgeHours, 지나치게 긴/많은 입력을 안전하게 거부. 2단계 비중·현금 데이터 수신/전송 및 기준 신규 적용은 승인 전 비활성. 현재 단위는 합성 자료만.

## CR-ALERT-3 — 발송 실패 경계·비밀 보호·최소 전송
- GAS forEach의 UrlFetchApp.fetch 예외는 루프 및 마지막 setProperty를 중단하므로 앞서 성공한 메시지도 기록 안 되어 다음 실행 중복. HTTP200만으로 성공 처리하므로 Telegram 응답 JSON ok 검증 없음. sent 손상 시 무조건 {} 초기화하여 대량 재전송 가능. 현재 GAS 시험은 문자열 확인에 그쳐 예외/부분 성공/저장 실패를 검증하지 않음.
- 가짜 UrlFetch/Properties/Lock으로 발송 전후 상태·성공 응답(ok===true, 예상 구조)·비정상 JSON·429/5xx·예외·부분 성공·기록 손상/저장 한도·잠금 실패·조용한 시간 시험. 앞선 확정 성공은 보전, 확정 실패와 수신 여부 불명(응답 유실 등) 분리. 불명은 무한 자동 재시도 금지; Telegram과 저장 간 원자성 불가로 정확히 1회 보장하지 말고 안전한 중복 억제/수동 확인 설계. 상태/메시지 수·길이 상한, 민감 토큰 포함 URL/원문 응답의 예외·로그 노출 차단. 테스트 함수도 실제 호출 없이 모의 시험만.
- 외부 채널 선택은 실제 투자정보 전송·토큰 사용·GAS 배포 승인 아님. 현재 공개 JSON이라도 보유 판단·근거 원문이 외부 전송되는지 점검; 기본은 민감한 종목/보유량/비중/금액/계좌/원문 없는 'HAS 확인 필요' 수준. 외부 전송 범위·개인 대화방/수신자 확인·비용/쿼터·개인정보/보관 및 bot 보안·긴급 정지 방법은 사용자 별도 결정. 실제 채널 연결·테스트 발송·토큰/채팅 ID 확인·GAS 변경·트리거 생성 금지.

## 완료 조건
위 CR을 단일 알림 안전 경계 보완 단위로 묶음. UI·기존 투자판정·합의 발행·계좌 저장 및 기존 예약 변경 없음. 실패 반례의 수정 전/후 근거, 순수 규칙과 가짜 GAS 통합시험, 전체 시험 및 skip 이유, 보호 핀·비밀값 검사, 실제 변경 SHA 보고. 운영 활성화·실제 외부 호출·비용 발생·main 병합·투자기록/백업 변경·주문 금지. 기존 fx-alpha 승인과 별개이며 price-verify/risk-guard 등 기존 선행 큐 보전. 새 GPT-ORDER 없음.
