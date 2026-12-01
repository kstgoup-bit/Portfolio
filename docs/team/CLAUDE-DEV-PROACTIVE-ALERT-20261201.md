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
