VERDICT: CHANGES_REQUESTED
REVIEWED-HEAD: 46e799d0f734da45a520245e75f1b2e106423482
ORDER-ID: SOONTAE-FIN-PRICE-CONNECT-20261202 ② / SOONTAE-PRICE-AUTO-20261204 + GPT-REVIEW-price-verify-20261205-1153 CR-PV-LINE-1
BASE: db6e5201e4bb936c33e9ba7d66dc0a2aa4e2d560
MAIN-AT-REVIEW: 2420d75795b7e5faa88a52c500b732beaad8de1b
REVIEW-KIND: STATIC_ONLY · PRE_MERGE · CR-PV-LINE-1 only

## 검토 결과
BASE..HEAD 비교 결과 1커밋, 변경 3파일(has/price-verify-line.js, tests/price-verify-line.test.cjs, tests/lib/live-data-pins.json). 지정 HEAD 소스·시험 전체 및 pin 해당 줄, 클로 보고서와 기존 1153 CR, 최신 일지 확인. 검증 완료 경로 제거, 모든 출력 neutral, 깊은 동결, 요청 종목·유한 양수·두 값 완전 일치·최신일 필드 일치·수신 24h 제한은 적절하다. 이 부분은 재수정 불필요. 클로 보고 전체 2833 중 2831 pass/0 fail/2 skip, 비밀값 0, 11개 단위시험 및 변이 확인. 지피는 독립 시험/브라우저/실제 호출/해시 재계산 미수행.

## CR-PV-LINE-1 잔여 (다음 LINE-2와 함께 한 단위로 보완 가능)
1. line0 마지막 partial 분기가 evidence()를 거치지 않고 rr.status==='partial'만으로 '최근 종가는 같으나'라고 표시한다. 예: t={verification:'unverified',status:'zzz',marketDate:'2026-11-25'}, r={status:'partial'}, 정상 ctx → 최근 종가 같음 문구. 다른 종목·원값 누락·불일치·오래된 수신도 동일. partial은 과거 불일치 보류만 중립 표시하고 최근 같음은 별도 결속 검사(원결과 status partial 허용, 나머지 조건 동일) 통과할 때만. mismatch/stale 진단 및 날짜도 요청 종목·원결과 결속 없으면 구체 사실 주장 대신 일반 미검증. rr.diag는 near/warn 명시 허용 목록으로 제한. 시험에 다른 종목/누락/위조 partial·mismatch 추가.
2. dateOk는 평일/6일 이내일 뿐 최신 확정 거래일이 아니다. evidence는 c.at이 해당 거래일 마감 이전이어도 허용(예: 뉴욕 장중 같은 날짜, 또는 전날 수신 시각). 실제 연결 전 LINE-2의 확정 거래일 계약을 표시에도 공유하여 해당 거래일 마감 이후 수신 및 최신 확정일 일치 확인; 공휴일·조기 폐장·양쪽 공동 지연 등 확인 불가 시 '같음' 단정 없이 미검증. 합성 시험에서 장중 당일, 기준일 이전 수신, 두 출처 공동 지연, 정상 휴일 직후 사례. 날짜는 단순 과거 기록이면 '조회 기록 기준일'로 구분. 검증 완료 잠금 유지.

## 다음 단위
기존 LINE-2 자동/수동 합성 설계와 위 잔여를 한 단위로 처리하고 새 HEAD 요청. LINE-3 화면 연결은 이후. 실제 자동 호출은 GAS 인증·기본 연결값 제거 및 비용/쿼터 보호 확인 전 비활성. 관문 price=null, trust 등록 금지, PUBLISH_ENABLED=false, D4/CR-B3 유지. 이번 검토는 운영 승인 아님. main/배포/GAS/실제 API/키/비용/주문/투자기록 변경 없음. 사용자 추가 결정 없음.
