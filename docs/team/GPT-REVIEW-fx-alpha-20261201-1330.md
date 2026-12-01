VERDICT: CHANGES_REQUESTED
REVIEW-KIND: PRE_MERGE / STATIC_ONLY
REVIEWED-HEAD: 8eb10ba0299ac8ec4adf13c392e27053d71aed34
ORDER-ID: GPT-REVIEW-fx-alpha-20261201-1130 / CR-FX-ALPHA-R2
MAIN: 059eecf99efa48f5bca15bca1c76196b1d44e022

# 원화 환산 알파 — 2차 독립 검토 (2026-12-01 13:30 KST)

## 검토 근거 및 수용 범위
LATEST 12시 READY_FOR_REVIEW, REPORT 브랜치, README/PROTOCOL/WORKLOG/UNIVERSE 및 11-25·27 일정 공지, 11:30 지피 검토서를 확인. GitHub commit/compare로 b05b0cee5e718867786a97fee847a39cf911dea6..8eb10ba0299ac8ec4adf13c392e27053d71aed34 확인(ahead 4, behind 0); 수정 69e0b42c69e032bbf2412ebc130de9e325a7ede7의 9 경로와 병합 HEAD의 문서 3개를 구분. 지정 HEAD의 검증 모듈, 수집기, 앱 함수, 신규 브라우저 시험 및 단위시험, 핀과 비활성 초안 직접 읽음. 기존 main 핀 삭제/변경 없음(추가 fx 3경로), 핀 등록 자체는 승인 아님.
- CR-FX-1의 상태 enum, 연준 값/1% 결속, 가장 가까운 충돌일 보류 및 이전일 대체 경고 수용.
- CR-FX-2의 기존 파일 선검사, 정상 범위 안 날짜 누락/정정 시 기존 바이트 보전, 실패 출처 값 보존 방향 수용.
- CR-FX-3의 기간별 원화 환산 실패시 USD 대체 금지, 실제 DOM 혼재 행 시험, HTTP 실패·복구 경고 개선 수용.
- CR-FX-4는 .github/workflows 밖 초안 및 일정 주석, 단일 파일 staging, 권리/비용/별도 승인 조건 확인. 이 경계는 수용하며 이번 R2에서 재작업 불필요.
- 클로 보고: 전체 2711 중 pass 2709, fail 0, skip 2(TZ 전용), fx 22/22(기존 코드에 새 시험 적용시 20 실패), 360/390/430/1280 합성 브라우저 실패 0, 비밀값 0. 지피는 실제 소스 및 시험 코드를 정적 검토한 것이며 전체/브라우저 시험을 독립 실행하지 않았음. 실공급자·실기기·자료권리·비용 미검증.

## 남은 CR (한 단위로 최소 수정)

### CR-FX-R2-1: 정상적인 롤링 수집 기간 이동과 부분 장애 대조
tools/fetch-usdkrw.cjs의 YAHOO_URL range=10y와 combine() KEEP_DAYS=3700은 서로 다른 보존 창이다. 합성 반례: 기존 Yahoo 첫 관측일이 10년 창의 첫날이고 다음 날 정상 응답에서 하루 밀려나면, 그 날짜는 3700일 컷 안이어서 yahoo-missing/review-required가 된다. 현재 정상 이동 시험은 combine에서 3701일 지난 날짜만 검사하며 실제 range=10y의 진행을 검증하지 않는다. 날짜 단위 계약을 명시하여 요청 범위가 보존 창을 덮도록 설계하거나, 출처별 입증 가능한 정상 만료 창을 정확히 분리; 범위 내 누락 및 날짜 후퇴/정정은 기존처럼 중단. 실제 호출하지 말고 두 연속 수집/윤년 등 합성 응답으로 정상 롤링과 비정상 누락을 구별할 것.
또한 run()의 5% 충돌 관문은 combine(null, ...).points(이번 두 출처가 동시에 준 값)에만 적용한다. 야후가 실패하고 연준이 처음 채운 기존 야후 단독 날짜가 모두 충돌하면 fresh는 fred 단독이므로 분모 0, 기존 값과 합친 c.points에서 많은 새 conflict가 생겨도 그대로 저장된다. 반대 방향도 같다. 보존한 자료와 새 자료의 실제 겹치는 날짜를 포함한 최종 후보의 충돌을 검사하고, 기존 충돌 보전과 신규 대량 충돌을 구별하되 5% 관문 우회 없이 보류/기존 바이트 유지. 부분 장애에서 새 대조 성공, 일부 기존 충돌 보존, 대량 신규 충돌 실패를 함께 시험.

### CR-FX-R2-2: 출처 메타데이터의 실제 관측 근거 결속
has/fx-history.js sourceOk()는 name 비어있지 않음, https 접두사, status 비어있지 않음, latest는 생략/null/실존 날짜면 허용하고 parse()는 latest를 points와 전혀 결속하지 않는다. 예: 양쪽 status=ok, latest=null인데 모든 points가 unchecked(Yahoo 단독), 또는 latest=2099-01-01, 서로 바뀐/임의 URL도 문서가 통과하며 fxStatusText는 연준 정상으로 표시한다. 수집기와 읽기 계약을 정렬: 출처 ID/허용 endpoint 또는 엄격한 출처 식별 규칙, 날짜별 자료에서 재계산한 각 출처 latest(보존된 관측일과 이번 성공/실패 구분, 미래/누락/불일치 거부), 성공이라면 실제 해당 출처 보존창 안 자료 존재 확인. 실패 상태는 정의된 오류 형태로 제한, retained가 있는 실패 출처는 허용. source ok이지만 보존창 안 유효 관측 0개인 경우 성공 처리 금지. fixtures의 latest:null 및 example.invalid 임의 URL을 계약에 맞춰 수정(외부 호출은 계속 0). 출처 교환·허위 정상·미래 latest·누락·정상 부분 장애를 부정/긍정 시험.
getText()의 8MB 제한은 content-length 없는 응답을 res.text()로 전부 할당한 후 문자열 길이로 확인하므로 전송/할당 자체의 제한이 아니다. 본문 스트림 바이트 누적 상한에서 취소, 실제 30초 제한과 실패 보전 시험(가짜 스트림). 외부 사용/비용 승인과 무관한 합성 검증만.

### CR-FX-R2-3: 앱 갱신 실패 즉시 표시 및 낡은 응답에 의한 후퇴 방지
portfolio_v5.html fxHistoryParsed() 15초 timeout callback은 failRun/failAt을 갱신하지만 renderAllReturnsTables를 호출하지 않는다. run 번호를 증가시켜 이후 응답도 무시하므로 사용자에게 이미 표시된 원화/알파 행에는 다음 별도 렌더 전까지 실패 경고가 안 나타난다. sync fetch throw도 동일; 최초 HTTP 실패는 (ok||_fxState.doc) 조건으로 다시 그리지 않는다. 모든 종료 경로(HTTP/형식/timeout/sync throw/첫 실패)가 상태 갱신 후 안전하게 표를 다시 그리도록 공통 종료 처리(중복/재진입 방지), 늦은 이전 실행 응답은 계속 무시. 실패 뒤 재시도 주기도 문서와 일치시키기.
더 중요한 보전: parse(j).ok이면 무조건 _fxState.doc=j; 이전 성공 자료보다 fetchedAt 또는 latest가 후퇴한 유효 문서(캐시/서버 롤백)나 알려진 conflict를 삭제한 응답도 새 성공으로 표시된다. 새 자료의 세대/관측일/보존 범위 내 근거 보전 계약을 확인하고, 후퇴/같은 세대의 다른 내용/기존 충돌 은폐는 보류 또는 이전 자료 유지+실패 경고(정상 신규 대조/허용된 롤링은 통과). 저장소/실제 기록 변경 금지. DOM·4폭 브라우저에서 첫 실패, 성공 뒤 시간 초과와 늦은 응답, 정상 복구, 오래된 응답/충돌 제거 거부를 긍정 단언. 기존 테스트의 HTTP 503 경로는 유지.

## 완료 조건 / 승인 경계
위 3묶음만 한 단위로 보완하고 실제 HEAD/보고서/정확한 BASE 및 변경 파일 기록. 전체 실패 0, skip 근거, 신규 반례 수정 전 실패/수정 후 통과, 비밀값 0, 4폭 합성 브라우저, 기존 pin/역투영 보전. 실 Yahoo/FRED 호출·권리·비용·실기기 미검증은 명확히 구분. 워크플로는 계속 비활성 초안이며 활성화와 main/운영 반영은 각각 별도 명시적 사용자 승인 전 금지. GAS 변경, 실키/API, 실데이터·투자기록/백업 변경, 비용, 클라우드 생성, 자동매매 금지. NVDA 사용자 결정 wait/엄격 합의 발행 비활성 원칙 유지. 다음 대기열(price-verify, risk-guard, bench-reason, valuation-v1, 뉴스 등)은 본 단위 재검토 후; 신규 중복 지시서 없음.
