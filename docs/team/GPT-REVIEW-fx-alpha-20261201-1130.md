VERDICT: CHANGES_REQUESTED
REVIEW-KIND: PRE_MERGE / STATIC_ONLY
REVIEWED-HEAD: b05b0cee5e718867786a97fee847a39cf911dea6
ORDER-ID: 사용자 2026-11-28 '1번으로 하자' / CR-FX-ALPHA-R1
MAIN: 1e8fd504f4812569ff64607e40e04b9f52639a18

# 원화 환산 알파 — 첫 독립 검토 (2026-12-01 11:30 KST)

## 범위와 확인 결과
LATEST의 READY_FOR_REVIEW, 지정 보고서, README/PROTOCOL/WORKLOG/UNIVERSE 및 11-25·27 일정 공지 확인. 브랜치 끝 ab5f9ff9는 보고서 전용 커밋. 최초 기능 638eb82..8b20ea4 및 실제 재기반 HEAD의 7 변경 파일 확인. 보고서 BASE 전체 SHA d542e40fb02b7bc85a72f24aa5e601d20ff4be37는 GitHub compare 404; 실제 d542e40은 d542e4094f96cbe6fe66868fa8edb13b6c919d1a. 올바른 전체 SHA로 비교하면 ahead 4, behind 0; 이후 main 변경은 보고 문서 4개뿐. 다음 보고부터 BASE 정확히 기재.
- 정상 산식 (1+USD수익률)*(종료환율/시작환율)-1, 국내 계산 불변 방향, 별도 정적 JSON, 명시적인 미검증 참고값은 타당.
- 핀 비교: portfolio_v5.html 핀 교체 및 fx-history.js, fetch-usdkrw.cjs 추가; 기존 fin 핀 삭제 없음. edits 역투영 5쌍 추가 확인. 핀 등록 자체는 코드 승인 아님.
- 클로 보고 전체 2699 = pass 2697 / fail 0 / skip 2; 비밀값 0 및 합성 브라우저 360/390/430/1280 결과는 보고 근거. 지피는 독립 정적 검토만 했으며 npm/Chromium/실제 공급자 호출 재현 안 함.

## 수정 요구 (한 단위, 함께 처리)

### CR-FX-1: 명시적 충돌 및 출처 상태 검증
has/fx-history.js at()는 당일 conflict이면 continue하여 4일 안의 unchecked 등 이전 값을 반환한다. 예: 11-19 충돌, 11-18 unchecked이면 11-19 조회 성공. 현 시험이 이를 정상으로 단언한다. 이는 '출처 간 차이가 크면 알파 보류' 표시와 충돌하며 중요 비교일의 알려진 충돌을 숨긴다. 조회 창에서 가장 가까운 관측일이 conflict이면 fx-source-conflict 보류; 결측/휴일 이전일 대체는 허용하되 대체일·시차·출처 상태 표시. CHECKS[x.check]는 prototype 상속 constructor/toString/__proto__ 및 배열 ['ok']도 허용 가능. 문자열 enum own membership, points 형식, sources/verification/tolerance 계약, 각 ok/conflict의 fred 값과 실제 1% 계산 결속 및 fred/unchecked 출처와 값 결속을 검증. 허위 ok, 잘못된 단위/누락 metadata, prototype 이름 및 비문자열, 충돌+직전 정상값 사례를 부정 시험. 합성 fixture도 실제 schema로 수정. 단일 출처 및 대조 전은 명시적으로 미검증, 확인된 자료로 승격 금지.

### CR-FX-2: 수집 후퇴·기존 근거 보전
tools/fetch-usdkrw.cjs run()은 기존 성공 파일을 읽지 않고 200개 이상이면 전체 교체. 과거 200일만 온 응답, FRED 장애 후 Yahoo만 성공하면 기존 대조 상태/충돌과 최근 관측을 잃을 수 있다. 실제 parseYahoo는 currency 누락 허용, 동일 날짜 중복은 마지막 값 승리; FRED도 중복 덮어쓰기. shape 오류를 다른 출처 성공으로 은폐 가능. 기존 유효 파일 검증 후 최신일 후퇴·보존 기간 내 누락/기존 ok/conflict 소실·중복 상충·정정 의심 응답은 자동 덮기 금지(기존 bytes 유지). 정상 보존기간 이동 및 명백한 휴일 결측 구분. 최초 수집·부분 장애는 공식/비공식 단일 출처 상태와 자료 관측일 표시, 새 unchecked로 기존 대조를 훼손하지 않음. Yahoo 통화 필수, 유효 일별 관측/날짜 의미(UTC와 뉴욕 관측일 차이) 명시, FRED 열/중복 검증, 빈 map을 정상 source ok로 표시하지 않기. fetch timeout/크기 상한 실제 적용 검토(워크플로 전체 10분 제한과 별개). 합성 기존 성공 파일 + stale/부분/정정/충돌/형식 반례 및 정상 진행 시험. 실데이터 호출 금지.

### CR-FX-3: 기간별 통화/실패 표시와 실제 앱 통합
portfolio_v5.html renderReturnsTable의 fxOk는 문서 전체 parse 성공만으로 제목 '원화 환산'을 표시하지만 benchmarkAssessmentForInterval은 해당 시작·종료 환율이 없으면 USD/mixed 수치로 fallback. 한 화면에 달러 수치가 원화로 잘못 읽힐 수 있음. 기간마다 실제 currency/status와 일치하도록 표시하거나 환산 실패 행은 수치를 보류하고 근거 표시; 알파는 계속 hold. fetch 실패/잘못된 신규 문서 시 기존 메모리 doc를 조용히 쓰는 경로도 최근 수집/관측일 및 갱신 실패 상태 분리, 오래된 대조 근거를 최신으로 오인시키지 말 것. 기존 테스트는 문자열 정규식과 일부 JSDOM 함수 결과 중심. 실제 DOM에서 여러 기간(원화 성공·기간 결측·충돌 혼재), 실패 후 복구, 4개 뷰포트 360/390/430/1280에서 값·통화·경고·보류 사유를 긍정 단언. 합성 전체 앱 검증은 실제 환산값이 없는 경로만으로 완료 처리하지 말 것. 실제 데이터·계좌·보유기록·저장소 변경 없음.

### CR-FX-4: 수집 워크플로의 승인 경계
.github/workflows/fx-usdkrw.yml은 schedule 및 workflow_dispatch와 contents:write를 즉시 추가하고 git add data/fx 전체를 staging한다. 파일 하나만 갱신한다고 했으므로 정확히 data/fx/usdkrw.json만 stage, 예상 밖 변경/경로·임시파일·실패면 중단, 수동 실행과 자동 실행의 승인/기본 비활성 구분을 제시. 사용량/저장소 공개 여부에 따른 Actions 비용 및 Yahoo/FRED 자료의 재배포·이용 권리 확인 전 무료·운영 가능 단정 금지. 이번 단위에서는 실행·스케줄 활성화·실제 수집·새 비용 금지. 운영 반영 시 별도 명시적 사용자 승인 대상. 필요하면 workflow는 비활성 초안으로 유지하고 활성화 조건만 문서화.

## 완료 조건
위 4항을 하나의 CR로 묶어 최소 수정. 기존 main의 fin 보호 핀/기능 보존, 변경분 정확한 핀 및 역투영, 새 실패 반례가 수정 전에는 실패하고 이후 통과함을 보고. 전체 시험 실패 0(정당한 skip 명시), 비밀값 검사, 합성 브라우저 4폭, 실기기·실제 Yahoo/FRED·권리·비용은 미검증 범위 명시. 새 실제 HEAD와 정확한 BASE로 READY_FOR_REVIEW 게시. NVDA 사용자 관망/엄격 합의 발행 비활성 유지. price-verify 등 다음 대기열은 이 단위 후, 중복 지시 없음.

승인 범위: 현 HEAD 미승인. main 병합, 운영 배포, GAS 변경, 실 API/비밀키, 실제 외부 수집, 클라우드 자원/비용, 투자기록·백업, 자동매매 금지. 사용자에게 별도 승인 요청할 시점은 수정 및 지피 재검토 이후.