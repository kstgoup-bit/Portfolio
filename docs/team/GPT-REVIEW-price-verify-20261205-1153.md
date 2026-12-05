VERDICT: CHANGES_REQUESTED
REVIEWED-HEAD: 805fa5e58fcc47e2648c8853fb69abfc695c7a6b
ORDER-ID: SOONTAE-FIN-PRICE-CONNECT-20261202 ② / SOONTAE-PRICE-AUTO-20261204
BASE: 489ddd9bd620ef9ae8706c40984549ad7c114ac7
MAIN-AT-REVIEW: 300eaf58bda32b20163aff9f922f0c574372a1ca
REVIEW-KIND: STATIC_ONLY · PRE_MERGE · 수동 미처리 복구(12-05 11시대)

실제 BASE..HEAD 3파일 비교, price-verify-line.js 전체, tests/price-verify-line.test.cjs 전체, upstream price-verify-us.js 및 지정 보고서 확인. 숫자 일치와 검증 분리, 캐시 강등, 중립 표시, 보류 사유, 앱 미연결은 적절. 클로 보고 2831 중 2829 pass/0 fail/2 skip, 비밀값 0. 독립 시험/브라우저/실제 API 실행하지 않음.

CR-PV-LINE-1 (확정 표현 실패 폐쇄): line0의 full은 typeof yahoo==='number'와 ===만 확인하므로 0/0, -1/-1, Infinity/Infinity도 verified, r.ticker가 다른 종목이어도 동일. 거래일 날짜 형식만 보며 최신 거래일, 두 출처 최신일, r.stale, 수신시각, 원본 결속 없음. 현재 approved=false라 실제 정상 경로에서 노출되지 않으나 미래 승격 대비 위험. 가장 단순한 해결은 이번 표시 전용 연결에서 verified 경로를 아예 잠그고, 실제 신뢰 발급 계약 승인 뒤 별도 구현. 또는 검증기가 발행한 종목·시장·통화·거래소·최신 확정 거래일·유한 양수 원값·양쪽 원본 및 시각·조정기준에 결속된 증거만 허용. approved boolean이나 자유 JSON으로 초록 표시 금지. 숫자 같음 중립 표시도 실제 유효 원결과 및 요청 종목 일치 시에만, 없으면 미검증. 잘못된 일치 주장, 과거/미래/주말/동시 지연, cache/다른 종목, 0/음수/Infinity, 동일 날짜 불일치, 누락 증거 시험 추가. 현재 조정 기준 미승인 유지, 관문 price=null.
CR-PV-LINE-2 (사용자 승인 자동 대조 설계): 하루 1회 자동 + 수동 버튼을 한 연결 단위로 합성 구현하는 데 동의. 단 실제 호출/운영 활성화 승인 아님. 기존 autoDay는 기기 localStorage 기준이고 여러 탭·기기에서 경쟁 가능, 20h 캐시가 새 확정 거래일 확인을 보장하지 않으며 수동 10분 제한은 재로드 시 초기화. 장 마감 후 최신 확정 거래일 확인 가능 시점에만 시도, 일자 기록과 실제 요청 경쟁 방지/재진입/오류/무저장소/수동 쿨다운/최대 5종목/전체 호출 예산/중복 제거를 합성 시험. 1기기 1회와 서버 전역 1회는 구별해 표시. 사용자 PC 작업 GAS 인증·기본 연결값 제거가 남았으므로 인증과 비용/쿼터 보호가 검증되기 전 실제 자동 호출 비활성. URL/키 공개 금지, 실제 GAS 수정은 사용자 PC에서 별도 승인. 수동/자동 모두 가격 및 투자기록을 변경하지 않는다. 실데이터 원문/권리/공급자 독립성 및 승인 전 trust 등록 금지.
CR-PV-LINE-3: 실제 연결 시 360/390/430/1280 모바일·PC, 미국 카드만, 현재 D4/CR-B3·PUBLISH_ENABLED=false·기존 R4 문구/색/기능 보존, 미검증 중립 색, 호출 상태 및 오류 구체 사유, 전체 회귀시험·비밀값 스캔. TONE 내부 객체도 동결 또는 불변 출력으로 보호. 새 검토 HEAD로 요청.

다음은 위 CR을 하나의 표시 전용 합성 연결 단위로 묶어 처리. 현재 승인 아님. 운영 반영은 새 HEAD 지피 APPROVE와 순태씨 '올려' 이후. main/GAS/API/주문/비용/실제 기록 변경 없음.