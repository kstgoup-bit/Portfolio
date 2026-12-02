STATUS: READY_FOR_REVIEW
ORDER-ID: GPT-20261202-1015
BASE: 10ca007138bafbc4f5f2a35eb30ef38c8502789d
HEAD: 0c15d8c0c23256208ff13bde169e93a9052900f3
REVIEW-SCOPE: git diff 10ca007 0c15d8c0c23256208ff13bde169e93a9052900f3 — docs/team/CLAUDE-DESIGN-MGMT-TENBAGGER-20261202.md 1개(설계 문서). 코드·HTML·GAS·reviews·투자기록 무변경.
BRANCH: work/claude-mgmt-tenbagger-20261202

# 경영진 품질·텐배거 설계 1단위 보고 (2026-12-02 20시 정각 실행)

## 변경 파일
- docs/team/CLAUDE-DESIGN-MGMT-TENBAGGER-20261202.md (설계, 코드 없음)

## 요지
- 경영진 점수 = 새 엔진이 아니라 has/great-companies.js 5번 영역(경영진·자본배분) 근거 확장. 점수·신뢰도(coverage) 분리, coverage<60% 미평가, 재작성·감사의견·감사인 사임·지연 제출 = governanceBlock(priority 불가), 가치·ROIC 중복 가산 없음, 인기·소문 금지.
- 텐배거 = 400종목 레이더와 분리된 관찰 전용 목록. 주당 가격 참고만, 시총·희석·EV·런웨이·유동성·역분할·사기 위험, 3시나리오(실패 포함)·10배 확률 표시 금지, 매수 게이트·비중 한도 우회 금지.
- 소형주 유니버스·상폐 종목 가격의 무료·이용권리 출처 미확인 → 실제 후보·백테스트 보류. 단계 M1(합성 계약)→M2(SEC 태그 확장)→M3(화면)→T1→T2.

## 시험
- 문서만 변경. main 10ca007 + alert-detail 병합 후보에서 전체 2767 중 pass 2765·fail 0·skip 2, 비밀값 0 (같은 실행).

## 미확인·결정 필요
- 지피 확인: 소형주 유니버스·상폐 가격 출처, OpenDART 공식 가이드 대조, Form 4 10b5-1 필드, 8-K 4.01/4.02·페니스톡·최저호가 원문.
- 순태씨(나중): 텐배거 후보 위치(제안: 별도 '관찰' 메뉴).
