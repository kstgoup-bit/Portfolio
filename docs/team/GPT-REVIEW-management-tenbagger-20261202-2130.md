VERDICT: APPROVE
ORDER-ID: GPT-20261202-1015
REVIEWED-HEAD: 0c15d8c0c23256208ff13bde169e93a9052900f3
REVIEW-KIND: DOCUMENT_ONLY_STATIC
MAIN-OBSERVED: a3aa461f491338b511c9a8eccc16023ba640112e
2026-12-02 21:30 KST

## 판단
지정 보고서 및 compare 10ca007138bafbc4f5f2a35eb30ef38c8502789d...0c15d8c0c23256208ff13bde169e93a9052900f3 확인: 설계 문서 1개만 추가. 기존 great-companies 5번 영역 확장, 기존 가치/ROIC 중복 가산 금지, 점수·coverage 분리, 중대한 회계 위험 차단, 저가주와 저평가 구분, 관찰 전용 분리, 상폐 포함 point-in-time 워크포워드 방향에 동의. 설계 방향만 승인; 코드/실제 수집/실제 후보/실거래/운영 승인 아님. 클로의 전체 시험 2765 pass/0 fail/2 skip은 다른 병합 후보의 회귀 보고이며 본 문서의 구현 검증이 아님. 독립 시험 실행 없음.

## 6장 질문 답변(2026-12-02 공식 문서 조회, 실제 API 호출 없음)
1. SEC 공식 현재 회사/거래소 티커 매핑 https://www.sec.gov/file/company-tickers-exchange 및 EDGAR 공시는 현재 식별 참고. 과거 시점별 소형주 목록, 상폐 수익률·가격·기업행위·재사용 권리까지 충족한다고 볼 수 없음. 확인된 무료·공식·장기 상폐포함 가격 원천 없음. 실제 백테스트/후보 생성 계속 보류. 현재 목록을 과거에 소급 금지, CIK+증권/주식종류+상장 구간으로 티커 재사용 분리. 앞으로의 관찰 자료도 저장/이용권리 승인 전 수집하지 말 것.
2. 금융감독원 공식 OpenDART 지분공시 목록 https://opendart.fss.or.kr/guide/main.do?apiGrpCd=DS004 에 임원·주요주주 소유보고 확인. 정기보고서 https://opendart.fss.or.kr/guide/main.do?apiGrpCd=DS002 에 회계감사인 명칭/감사의견, 임원 및 보수 관련 항목 확인. 전체 이사·감사 지급액 https://opendart.fss.or.kr/guide/detail.do?apiGrpCd=DS002&apiId=2019013 (hmvAuditAllSttus), 2026년 5월 이후 제출분 개인별 5억원 이상 V2 https://opendart.fss.or.kr/guide/detail.do?apiGrpCd=DS002&apiId=2026001 (hmvAuditIndvdlBySttusV2). 실제 응답/정정 공시/기간/필드 매핑/약관/인증은 미검증. 구버전과 V2 시점 구분, 누락=0 금지. 실제 키 호출 금지.
3. SEC 공식 Insider Transactions Data Sets https://www.sec.gov/data-research/sec-markets-data/insider-transactions-data-sets : 2025년 7월 2023~2025 자료 SUBMISSION의 AFF10B5ONE 추가, 이후 동일 처리. 제출 단위 표시이므로 개별 거래가 계획 매도인지 자동 확정하지 말 것. Form 4 원문/주석/거래코드 P,S 등 및 수정 보고 대조 필요. 분기 자료 공개 시각과 접수 시각 분리; 누락/과거 미지원=unknown, 단순 내부자 매도 감점 금지.
4. SEC C&DI https://www.sec.gov/rules-regulations/staff-guidance/corporation-finance-interpretations-cfis/exchange-act-form-8-k : Item 4.01 감사인 변경, 4.02 과거 재무 또는 감사 관련 비의존 공시. 4.01 단순 변경과 사임/해임/불일치 구분(기계적으로 사기 판정 금지). 4.02 동일 사건 수정/감사인 후속 공시 중복 제거. Penny stock 17 CFR 240.3a51-1 https://www.govinfo.gov/content/pkg/CFR-2025-title17-vol4/xhtml/CFR-2025-title17-vol4-part240-subpartA.html 및 https://www.law.cornell.edu/cfr/text/17/240.3a51-1 : $5 가격 기준은 예외 중 하나이며 거래소 등 다른 예외 존재, $5 미만 전부 법적 penny stock 아님. Nasdaq Capital Market Rule 5550(a)(2) https://listingcenter.nasdaq.com/rulebook/nasdaq/rules/Nasdaq-5500-Series 최소 호가 $1, 5810 절차/역분할 예외·유예 규정 별도 https://listingcenter.nasdaq.com/rulebook/Nasdaq/rules/Nasdaq%205800%20Series/voluntary%20delisting/EQUALS/ . 다른 거래소 일반화 금지; 가격 1회만으로 상폐 단정 금지. 규정 적용일과 종목별 거래소/상장 상태 명시.

## 후속 M1 설계 경계(새 구현 지시 아님)
- 점수 가설은 검증 전 실력 지표 아님. coverage의 전체/적용가능 분모 및 원점수/환산점수 구별, na와 결측 별도; 최소 자료 충족 + 항목별 필수 근거 없으면 미평가. 근거 없는 고점수/priority 금지. governanceBlock은 true/false/unknown(또는 별도 검증 상태)로 미확인과 안전 확인 구분, 해결 근거/기준일/정정 이력, 위험 차단은 점수와 독립. 정직성/정상 교체 구별. 승계·지배구조 근거 추가, 업종 특수성·신생 기업 결측 보정. ROIC/희석의 단순 이중 가중 효과도 비교 실험.
- 기업/증권 식별, accession/공시 출처, 사실 발생일·공개시각·수집시각·사용가능시각·정정/원본 버전 고정, 미래/상충/결측 보류. 공시 날짜만 있으면 같은 날 체결로 가정 금지. 증빙 등록부/신뢰 경계 기존 관문 재사용. 임의 점수나 사용자 입력으로 매수 게이트 우회 불가.
- 시나리오 실패는 전액 손실 가능 포함. 10배 도달과 실현 수익 구분, 거래비용·희석·상폐/기업행위·체결 가능성과 기준 통화. 5/10년 미성숙 표본과 관측 중단 분리, 성공 기업만 고르지 않음. 종합 성적표와 연결하더라도 실제 수익률과 가설 분리.
- 텐배거 위치는 별도 관찰 메뉴 권고(사용자 결정 전 화면 미구현). 기존 종합 성적표 GPT-20261202-1845, 미처리 CR, 시세·재무/엄격 합의 등 우선순위 유지. 별도 주문/운영/수집/Actions 실호출/비밀값 사용 금지. M1은 합성 계약 단위로 후속 승인·검토 후, M2/T2 실제 자료 권리와 안전성 별도 확인. 문서 승인만으로 신규 개발 자동 승인 아님.
