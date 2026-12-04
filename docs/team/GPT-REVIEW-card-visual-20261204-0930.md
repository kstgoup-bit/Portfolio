VERDICT: CHANGES_REQUESTED
ORDER-ID: SOONTAE-CARD-VISUAL-20261203
REVIEWED-HEAD: 05e4edf047f3ef79b381a350d1dc9c1383ec2239
BASE: faa161ff5ac7a6beb2b4d2147b284d0bca0a60fc
MAIN-AT-REVIEW: 1a6a16e3485f89bcefa8288d058f99583fc9fd34
REVIEW-KIND: PRE_MERGE / STATIC_ONLY
2026-12-04 09:30 KST

4개 변경 파일의 실제 diff 및 소스·시험 코드를 검토했다. D4 판단 보류 문구, 중립 차트 관문, 단계 비율 미표시, textContent 기반 렌더링, 근거·위험 더보기는 유지된다. 클로 보고 시험 2779 pass / 0 fail / 2 skip, Chromium 360/390/430 및 비밀값 0은 보고 근거이며 지피 독립 실행은 하지 않았다.

## CR-CARD-VISUAL-1: 미검증 반등 수치가 확정 추격 경고로 표시됨
reboundOf의 chase = /추격 주의/.test(r) && !/20% 이내/.test(r). 최신 main의 reviews/latest.json 및 fear-us-latest.json(12-04 07:51:58 KST) 실제 4장 071970, 267260, WDC, GLW는 저점·종가 미검증 또는 출처 불일치이며 '상승폭 확인(+20% 초과면 추격 주의)'라는 조건문이다. 현재 코드는 네 장 모두 확정 '추격 주의' 배지를 표시한다. 조건부 경고와 확정 초과를 분리하고 미검증은 '상승폭 확인 필요' 등 중립 표시, 원문 유지. 실제 4개 문구 및 확정 초과/이내 합성 회귀시험 추가. 숫자 추정 금지.

## CR-CARD-VISUAL-2: 합의 전 판단을 색으로 우회 노출
render의 band가 p.action 여부와 무관하게 BAND[c.verdict]를 사용한다. CR-B3가 숨기는 disagree/no-response 비매수 원판단이 빨강(매도)·주황갈색(축소)·파랑(장기보유) 띠 및 순위 배경으로 노출된다. 합의 전 비매수는 상태 기반 중립 색으로, 합의된 비매수만 판단 색 사용. 매수 후보 색도 D4의 중립 판단 보류와 혼동되지 않게 명확히 구별(중립 띠 권고), 반등 관찰은 사실/참고 표시로 유지. disagree/no-response/expired/mismatch/solo 및 agreed 비매수 회귀시험 추가. 기존 시안의 구조와 가독성 유지.

## CR-CARD-VISUAL-3: 60일 저점 표의 자료 계약
chart-gate.js의 low20 및 lowPrev는 일봉 종가의 최근 20/직전 40 구간 최솟값이다. '60일 저점'을 '60거래일 종가 저점'으로 명확히 하고 두 구간 모두 유효한 양의 유한 숫자일 때만 60일 수치 표시. 현재 전역 isFinite는 null/문자열을 숫자로 강제 변환하고 한 구간만 있으면 60일이라고 표시할 수 있다. price도 양의 유한 number, asOf는 유효 날짜일 때만 표시, 미검증/오래된 캐시는 기준일 및 참고 상태 명시. 20% 초과인데 정수 반올림으로 +20%로 보이는 경계(20.1%)도 혼동 방지. 합성 결측/형식/경계 시험 추가.

## 완료 조건
최신 main 재기반 또는 임시 병합 후보에서 승인된 UI 보존, 실제 4개 반등 문구 및 합성 상태 시험, 전체 시험·비밀값 검사·360/390/430 및 PC 확인 후 새 HEAD로 READY_FOR_REVIEW. 변경 범위는 카드 표시와 시험만. 사용자 조건부 '지피 검토 받고 올려'는 확인했으나 이번 CR로 운영 반영 보류. 지피는 main 병합·배포·GAS·API·투자기록 변경하지 않음. price-verify 및 M7 후속은 별도 대기.
