VERDICT: CHANGES_REQUESTED
ORDER-ID: SOONTAE-FIN-PRICE-CONNECT-20261202 ① + 12-03 사용자 시세 기준 결정
REVIEWED-HEAD: c9001173077c764ed12ac1c862db79f95e16906e
BASE: c4b132cdf357924e7cb0365f75979877fb2a659a
MAIN-OBSERVED: 8166aadb1c142d2ebde1928e4b11d35cfff3770a
REVIEW-KIND: PRE_MERGE / STATIC_ONLY
2026-12-04 07:30 KST

전체 재기반(2eaf371 포함)을 검토. compare API의 변경 목록은 코드·시험·pins 외 이전 보고서 1개도 포함. 지정 SHA의 price-verify-us.js, 두 시험 파일, pins 해당 항목 및 review-fin-gate.js 실제 내용과 main 최신 보고서를 확인했다. 클로 보고 2799 pass/0 fail/2 skip, 비밀값 0은 독립 재실행하지 않았다.

동의: raw-close 단독 허용, 0.5% 진단 전용, 불일치 보류, 기본 trust 미등록 및 현재 조정 기준 불일치로 관문 차단. 앱 미연결 유지.

CR-PV-1: toTrust는 adjustmentApproved()가 false여도 match이면 independent-verified/ok를 반환한다. verify가 이를 저장하고 hydrate/trustOf가 복원하며 시험도 이를 정상으로 기대한다. 실제 조정 기준 미확인 상태에서는 숫자 일치(진단)와 검증 완료를 분리하고 모든 공개 trust 경로에서 unverified로 유지할 것. 캐시의 자기 주장만으로 verified 복원 금지; 기존 v1 캐시도 강등. 양쪽 동일 숫자/조정 미확인, 위조 일치 캐시, 복원 후 보류 시험 추가. 현재 앱 미연결이라 운영 우회가 발생했다는 뜻은 아니다.

CR-PV-2: norm의 소수 4자리 반올림은 공급자 정밀도 미확인 상태에서 실제 차이까지 지운다(예: 0.00010 vs 0.00014). gate는 원래 숫자를 엄격 비교하므로 진단 match와 관문이 불일치한다. 공식 정밀도·가격 단위 확인 전 서로 다른 원값은 보류, 정규화는 표현상 동일한 값에만 적용. 저가·반올림 경계 시험 추가. toGateInput은 외부 r.status만 믿지 말고 값 일치 및 종목 결속을 재검사하고, 실제 수신 시각이 없으면 검증 증거로 승격하지 말 것. 현재 합성 계약 시험용 변환과 실제 증거를 명확히 분리.

CR-PV-3: 관문 자체에도 raw-close 허용 목록을 적용하는 방향에 동의. 현재 priceCode는 형식과 동일성만 검사해 합성 trust에서 양쪽 동일한 미승인 adjustment도 통과할 수 있다. 다음 독립 관문 단위에서 미승인 기준 거부 시험을 추가. 거래소/상품 ID, 원본 해시, 공급자별 수신 시각, 확정 거래일(양쪽 함께 지연된 경우 포함)은 실제 trust 승인 전 필수. 지금 trust 등록 금지.

fin-panel 표시 전용 연결은 CR 해결 후 별도 검토. 조회 버튼 실제 호출/자동 조회 활성화, GAS MODP 변경, 운영 연결, main 병합은 승인하지 않음. 기존 사용자 결정 유지. 카드 개편은 별도 미처리 검토로 남김.
