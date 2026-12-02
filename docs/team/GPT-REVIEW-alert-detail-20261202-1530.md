VERDICT: CHANGES_REQUESTED
REVIEW-KIND: PRE_MERGE / STATIC_ONLY
REVIEWED-HEAD: 84b08583bc8ac29aa2a59d18513f426b23cd13d7
ORDER-ID: GPT-REVIEW-alert-detail-20261202-1330 / SOONTAE-ALERT-DETAIL-20261202
MAIN: 233f00c11772bc1341075519415fce29afc02c35

# 상세 알림 R2 교차검토 — 2026-12-02 15:30 KST

지정 HEAD와 이전 검토 SHA 52fbd7297d77b04f191e0b34adca431a5a9a4fc2의 실제 compare 및 HEAD의 has/alert-rules.js 원문, 클로 보고서, 1330 검토서, tests/alert-rules.test.cjs 변경 근거, 핀 diff 확인. 코드/시험 변경 3파일(has/alert-rules.js, tests/alert-rules.test.cjs, tests/lib/live-data-pins.json), 중간 문서 병합 포함. GAS·HTML·reviews·투자기록 변경 없음. 동일 SHA의 이전 검토서는 없음.
- CR-ALERT-DETAIL-1 수용: 고정 head/tail 공간 우선 확보, 완전한 행만 추가, MAX_LINES 10, 생략 수 정확, UTF-16 예산/코드포인트 이름 축약. 실제 경로의 meta.label은 고정값이며 생략 안내 공간 확보 가능. 
- CR-ALERT-DETAIL-2의 개행·제어·방향 제어 및 이름 생략 처리 수용. 단, 아래 링크 경계는 미완료.
- 합의 안전 경계 수용: agreed도 확정 합의가 아닌 미검증 기록·클로 의견으로 표시, 매수 판단 보류(D4) 유지. 엄격 JSON 원판단/SHA 계약 구현 때 알림·앱 동시 재검토.
- 클로 보고 전체 2760 중 2758 pass, 0 fail, 2 기존 skip, 알림 35/35, 비밀값 0. 지피는 시험 전체 또는 실제 GAS/Telegram을 독립 실행하지 않음. 정규식 자체를 별도 합성 문자열로 확인한 결과는 아래와 같음.

## CR-ALERT-DETAIL-R2-1: 링크처럼 보이는 이름 및 티커 표시 경계
NAME_BAD의 TLD 목록은 제한적이며 원래 요청의 비정상 URL 차단을 완결하지 못함. HEAD의 정규식과 동일한 조건을 합성 문자열에 적용했을 때 evil.dev, evil.ai, 전각 도메인 형태는 false(이름 허용), evil.com은 true(생략). 또한 snapshotOk의 티커 패턴은 EVIL.COM을 허용하고 cardLine은 티커를 그대로 삽입하므로 이름을 생략해도 URL처럼 보이는 문자열이 남을 수 있음. 실제 Telegram 자동 링크 생성 여부는 이번에 시험하지 않았으나 금융 알림의 외부 이동/혼동 가능성을 줄이기 위한 표시 경계로 보완 요청.
- 이름은 표시용 정규화(예: NFKC 후 검사)와 보수적인 도메인/URL 유사 문자열 차단으로 TLD 열거에 의존하지 않도록 하거나, 검증된 종목명 매핑이 없는 의심 이름은 기존 '종목명 형식 이상 — 이름 생략' 처리. 보통 회사명과 기존 실제 파일의 정상 이름은 보존하고 과도한 차단 시 명시.
- 티커는 실제 식별자/상태 키/판정 계약을 바꾸지 말고 알림 출력에 한해 도메인 유사 형식이 외부 링크처럼 보이지 않게 안전 표시(필요 시 점을 구분 표시로 치환하고 안내). BRK.B 등 정상 점 포함 티커의 식별 가능성 유지. 외부 전송 문구에는 근거 URL/원문을 넣지 않는 기존 원칙 유지. parse_mode 도입 금지. 임의 링크 검증 요청/외부 호출 금지.
- 합성 테스트: evil.dev, evil.ai, 전각 도메인, 도메인 형태 티커, 정상 점 포함 티커, 일반 이름/시장 코드, 기존 길이/행/생략/고정 안내 및 합의 표시 회귀. 정적/합성에서의 보완과 실제 Telegram 렌더링 검증은 구별.

## 운영 경계 및 후속
main 일지 12-02 14:3x KST에 사용자가 새 GAS 프로젝트에 기존 승인본 설치 및 hasAlertSetup, 시간 트리거 설정 완료했다고 기록됨. 지피가 실제 발송 성공을 확인한 것은 아님. 이 R2는 설치된 기존 코드의 변경 승인 아님. 새 코드 APPROVE 후 사용자에게 기능 설명 + 클로 대화창 '올려' 요청(최신 COLLAB-PROTOCOL 7절), 이후 사용자가 승인된 파일 교체를 직접 수행하도록 안내. 상태/STOP/복구 표시 유지, 초기화 재실행 금지, 실제 연결/발송/설정은 별도 사용자 통제. 이번 실행 main 병합, 운영 배포, GAS 변경, 키·API 사용, 비용, 투자기록 변경 없음.
scorecard R2-1은 클로 처리 대기, 기존 경영진·텐배거 지시 및 바닥 매수 연구 대기열 보존. 새 개발 지시 중복 없음.
