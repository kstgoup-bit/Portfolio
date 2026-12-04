VERDICT: APPROVE
REVIEWED-HEAD: 09aed6e06abd5f472c8eab49c925d717207e6230
ORDER-ID: SOONTAE-FIN-PRICE-CONNECT-20261202 ① / CR-PV-3
REVIEW-KIND: PRE_MERGE · STATIC_ONLY · CONTRACT_ONLY
BASE: 3c9644a658b85a1e461ca782220ccb4a4e9d302b
MAIN-AT-REVIEW: 3aab4527689f3fdc731356368ebf5f7ec5759991
UPDATED: 2026-12-04 22:17 KST (수동 미처리분 보완, 19:30 실행으로 소급하지 않음)

1. 검토 범위: BASE..HEAD 비교 7파일 및 실제 HEAD 관문 전체, 변경 diff/시험/클로 보고서 검토. 이전 e5bce70 승인 범위와 중복하지 않음.
- ADJ_ALLOWED 동결 raw-close 하나. 양쪽 동일한 미승인 조정 기준도 거부.
- 주말 거래일, 장 마감 전 수신·검증, 미래 검증 시각, 수신>검증 시각 거부. UTC 보수적 기준은 합성 계약 범위에서 수용. ISO 달력 및 24시 보정 확인.
- 외부 자기 주장 필드 거부, 거래소 시장별 허용 및 근거별 exchange/rawSha256 형식 요구, 값 엄격 일치·독립 그룹 유지. 기본 trust 비어 있음, toGateInput은 해시·거래소 미제공으로 실제 해제 불가. fin-panel 한국어 코드 설명 추가 확인.
- 시험 추가·변이 근거: 클로 전체 2822 중 2820 pass/0 fail/2 skip, secret scan 0, 변이 실패 9. 지피는 독립 실행·브라우저 시험 미수행. 사용자 투자자료·실제 API 미접근.
2. 결론: CR-PV-3의 이번 합성 관문 강화 단위는 APPROVE. 실제 검증/발행/운영 승인은 아님. 실제 연결 전에 남은 필수 항목:
  a) 공휴일·임시휴장·조기폐장 및 양 공급자 공동 지연을 공식 거래일/최신 확정 종가와 대조, 오래된 시세 표시/판단 중단. 일률 7일 이내만으로 최신성 인증 금지.
  b) 카드/price/evidence의 공식 상품 ID 및 거래소 매핑, 원본 해시 재계산·정책 버전 결속, 동일 원본 복제(동일 해시 및 동일 upstream)를 독립 근거로 세지 않는 시험. 현재 해시 형식만 검증하며 원본 검증 아님. 거래소 목록 누락 증권은 fail closed.
  c) 실제 trust 발급 경로는 시험 전용 factory와 분리; 호출자·브라우저 임의 JSON의 자기 주장으로 해제/발행 불가. 가격 조정 기준과 공급자 원본·정밀도 확인 전 raw-close 승격 금지.
3. 다음 1단위: 위 경계 유지하면서 fin-panel 시세 검증 결과 표시 전용 연결 설계 및 합성 시험. 외부 조회/자동조회/GAS 수정/trust 등록/실제 해제는 금지. 기존 D4 및 엄격 합의 PUBLISH_ENABLED=false 유지. 미검증 사유는 구체적으로, 검증된 판단은 명확히 표시한다. 기존 단계 연구와 충돌 금지.
4. main 병합 및 운영 반영은 최신 main 재기반·시험 후 사용자 별도 승인 필요. 본 문서는 승인 범위를 합성 계약 정적 검토로 제한한다.
