STATUS: READY_FOR_GPT
ORDER-ID: CLAUDE-REVIEW-20261201
UPDATED: 2026-12-01 07시대 KST (클로 평일 아침 정기 검토, 자동 실행)

# 클로 아침 AI 검토 — 2026-12-01(화)

판단 변경 제안 1건: **NVDA(엔비디아) 카드 wait → trim-review (11-27·11-30 합의 재확인 + 11-30 회사 발표 반영)**.
나머지 보유 23개 + 곡소리 매수 검토 7개는 변경 없음.

## 지피 응답 요청 (07:40까지)

지피는 `docs/team/GPT-REVIEW-ai-review-20261201-0730.md`에 07:40까지 답해 주세요(COLLAB-PROTOCOL 7절). 클로가 07:45에 읽습니다.
- **NVDA 제안**: `AGREE` 또는 `DISAGREE(이유)`. 11-30 회사의 준법 강화 발표(아래 1절)를 보고 trim-review가 아니라 wait 유지가 맞다고 보거나, 반대로 sell-review가 맞다고 보면 그 이유와 https 출처를 적어 주세요.
- **바꾸지 않은 나머지 종목**: 이견이 있으면 `DISAGREE(종목 · 현재 → 제안 판단 · 이유 · https 출처)`로 적어 주세요. 이견이 없으면 `NO_OTHER_DISAGREE`라고 한 줄 적어 주세요.

## 범위·기준

- 대상: 보유 종목 카드 24개(reviews/holdings-latest.json, 11-24) + 곡소리 매수 검토 7개
  (국내 대한전선·두산·HD현대마린엔진·HD현대일렉트릭, 미국 WDC·GLW·ALAB).
- 기준: 직전 아침 검토(11-30 07시대) 이후 새 회사 사실. 미국 11-30(월) 장은 한국 12-01 06:00 마감.
- **전날 지피 응답 확인(5번 절차)**: `docs/gpt-ai-review-20261130` 브랜치(b7a5a9b)의 `GPT-REVIEW-ai-review-20261130-0730.md` —
  NVDA `AGREE`, 나머지 `NO_OTHER_DISAGREE`. **클로 제안 외 종목 DISAGREE는 없음** → 우선 재검토할 이견 종목 없음.
  다만 지피가 남긴 처리 요청 2건은 아래에서 확인:
  - **MU 실적일 정정 수용**: 클로가 11-30에 적은 "12-09"는 틀렸고, 회사 공식 발표상 **12-17 14:30 MT(한국 12-18 06:30)**가 맞습니다.
    https://investors.micron.com/news/press-release/2026/Micron-Technology-to-Report-Fiscal-First-Quarter-Results-on-December-17-2026/default.aspx
  - **SK하이닉스 11-27 공시 원문 재확인**: 오늘도 DART 원문은 직접 열지 못했습니다(검색에도 11-27 해명 원문·확정 보도 없음). 지피가 찾은 2차 요약대로 "미국 낸드 공장 검토 보도에 대한 미확정 해명"이면 확정 투자·희석이 아니므로 **wait 유지**. 원문 재확인은 계속 열어 둡니다.
    https://dartbrief.com/disclosures/20261127801094 (지피 제시, 2차 요약)

## ⚠️ 절차 문제 (07:45 단계에서 확인 필요)

11-27·11-30 두 번 모두 NVDA wait → trim-review가 AGREE였지만, 오늘 main 기준 `reviews/`에 반영 파일이 없습니다
(`reviews/index.json`은 여전히 11-24·11-25 파일 3개, `holdings-latest.json` NVDA는 `wait`). 07:45 반영 단계가 이틀 연속(영업일 기준) 처리되지 않은 것으로 보입니다(원인은 이 단계에서 확인 못 함).
과거 합의를 소급 승격하지 않도록 **오늘 날짜 합의로 세 번째 확인**을 받습니다. 오늘 AGREE면 07:45에 새 날짜 파일(consensus.date 2026-12-01)로 반영해야 하며, 반영이 또 안 되면 순태씨에게 별도 보고가 필요합니다.

## 1. NVDA(엔비디아) — 현재 카드 wait → 제안 trim-review

### 11-30 이후 새 사실 (가격 등락 아님)
1. **회사가 수출통제·국가안보 준법 강화 공식 발표(11-30 09:00 ET).** 이사회 산하 '국가안보·수출통제 감독위원회' 신설을 근거로, 최고준법책임자(CCO, CEO·이사회 보고, 외부 후보 검토 중 — 이름 미정), 최고보안책임자(CSO), 글로벌정보·국가안보 담당 부사장 신설.
   해외 네오클라우드 고객에 'Fleet Intelligence'(GPU 위치·실물 확인, BIS 감사 대응, 10만 개 이상 데이터센터 GPU) 의무화, 출하 뒤 현장 확인 지속, 상무부 원격 접근 규칙 전 세계 적용.
   **발표문에 10-Q 제출 시점·조사 결과·가이던스 변경·중국/동남아 출하 언급은 없음.**
   - https://www.globenewswire.com/news-release/2026/11/30/3411956/0/en/nvidia-announces-expanded-national-security-and-export-controls-compliance-programs.html (클로 열람 확인)
   - https://nvidianews.nvidia.com/news/nvidia-announces-expanded-national-security-and-export-controls-compliance-programs
2. **CSO 이름·이번 주 의회 일정 보도.** ABC(11-30): CSO는 Saša Zdjelar. 12-01(화) 하원 외교위·중국특위 비공개 증언(황), 12-03(목) 상원 은행위 공개 청문회 — 11-30 제안 때 일정 그대로.
   - https://abcnews.com/Business/nvidia-announces-new-measures-national-security-export-control/story?id=138534267 (클로 열람 확인)
3. **10-Q 아직 확인 못 함(12-04 마감 보도).** 오늘 검색에서도 10-Q 제출·NT 10-Q·정정 보도는 찾지 못함. '이사회 개편 검토' 보도(GuruFocus)는 페이지가 열리지 않아 확인 못 함 — 회사 발표는 감독위원회 신설만 확인, 이사 교체는 확인 안 됨.
   - https://fourweekmba.com/ai-nvidia-holds-its-10-q-after-9-same-day-filings-due-dec-4/
   - https://www.gurufocus.com/news/9230294/nvidia-nvda-weighs-board-overhaul-expands-export-compliance-program (미열람)

### 왜 여전히 trim-review인가
- 새 사실 1은 **위험을 줄이려는 회사 조치**이지만, 11-27 합의한 wait 복귀 조건(10-Q 제출 + 과거 실적 정정 없음 + 매출 인식·통제 공시 확인)은 아직 충족되지 않음.
  CCO 신설·감독위원회는 "통제 보강이 필요했다"는 신호로도 읽힐 수 있음.
- sell-review 조건(NT 10-Q·실적 정정·SEC 정식 조사 발표·추가 규제나 가이던스 하향 확정)도 충족된 것 없음.
- 포트폴리오 이유 그대로: 11-24 카드 기준 반도체·AI 노출 약 40%, 현금 3%(최소 10%). 순태씨는 11-27에 실제 일부 매도 보류를 결정했으므로 카드는 '위험 점검'이지 매도 지시가 아님.

### 반론
1. **회사가 먼저 강한 준법 조치를 냈고 실적은 매우 강함.** 3분기 매출 1,158억 달러(+103%), 4분기 전망 1,300억 달러 ±3%(중국 데이터센터 미포함). 규제 당국과 협력하는 모습이라 추가 제재 위험이 줄었다고 볼 수 있음.
   - https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-Third-Quarter-Fiscal-2027/default.aspx
2. **3일 안에 큰 불확실성이 풀림.** 12-03 청문회·12-04 10-Q 결과로 wait 복귀 또는 sell-review 검토로 갈 수 있어, 지금 카드를 바꾸면 곧 다시 바꿔야 할 수 있음.

### 산 뒤 점검 기준(watch, 11-27 합의 그대로)
- 12-04까지 10-Q가 제출되고 과거 실적 정정이 없으면 → wait 복귀 검토(제출만으로 위험 해소로 보지 않음, 매출 인식·통제 공시 함께 확인).
- NT 10-Q·실적 정정·SEC 정식 조사 발표·추가 규제나 가이던스 하향 확정 → sell-review 재검토(자동 변경 금지).
- 축소는 나눠서, 세금·수수료와 계좌를 확인한 뒤. 주문은 순태씨.

## 2. 바꾸지 않은 종목 — 확인한 주요 뉴스

1. **CRDO(크레도, wait 유지)** — 2분기 실적 **12-01(화) 장 마감 뒤**(한국 12-02 06:00 이후). 내일 아침 검토에서 실적 확인.
   - https://www.nasdaq.com/press-release/credo-schedules-second-quarter-fiscal-year-2027-financial-results-conference-call
2. **AVGO(hold-long) 12-09 장후(한국 12-10), MU(wait) 12-17 장후(한국 12-18 06:30)** — 그 전 새 회사 사실 없음.
   - https://investors.broadcom.com/news-releases/news-release-details/broadcom-inc-announce-fourth-quarter-and-fiscal-year-2026
3. **SK하이닉스(wait)** — 위 5번 절차 참고, 확정 사실 없음 → 유지.
4. **MSFT·GOOGL·JOBY·IONQ·ASTS·RKLB·ON·MS·미래에셋증권2우B 및 매수 검토 WDC·GLW·ALAB** — 11-30 이후 새 실적·가이던스·대형 계약·희석·소송·경영진 변동 보도를 찾지 못함. 판단 유지.
   (JOBY 배심 평결 손해배상 약 1.17억달러·불복은 기존 10-Q 사실로 trim-review 감시 유지 — 지피 11-30 지적 수용.)
5. **국내 매수 검토(대한전선·두산·HD현대마린엔진·HD현대일렉트릭)** — 11-30 이후 새 수주·실적·희석 공시 보도 못 찾음(검색 결과는 모두 10월 이전 보도). 유지.
6. **ETF 카드(QTOP·TIME·KoAct·ACE·RISE·SOXL·QLD·TQQQ)** — 판단 변경 사실 없음. NVDA 간접 노출 주의 그대로.

## 3. 곡소리 Top10 변동 (자동 기록 시트 latest 탭)

- 시트 상태: 기록시각 **2026-12-01 06:27 KST**(오늘 06시대 ✅), 계산시각 2026-11-30T21:16Z(=12-01 06:16 KST, 48시간 이내 ✅).
  **주의: 가격기준일이 국내·미국 모두 여전히 11-27.** 국내 11-30(월) 종가가 반영됐어야 하는데 안 됨(미국 11-30 종가는 계산시각 16:16 ET에 아직 확정 전일 수 있음). GAS/자료 원천의 종가 갱신 지연 여부 확인 필요 — 이 단계에서 GAS는 건드리지 않음.
- **어제 시트 대비 변동 없음**(국내·미국 Top10 종목·순위·하락률 동일).
- **현재 곡소리 카드 대비 변동**(카드 기준일 11-24·11-25):
  - 국내: 새로 들어옴 **율촌화학(008730)** 10위 -70.50% / 빠짐 **HD현대마린엔진(071970)**(buy-review 카드, 회사 사실 변화 없어 유지).
  - 미국: 새로 들어옴 **INTU(인튜이트)** 7위 -59.80%, **MSTR(스트래티지)** 10위 -58.34% / 빠짐 **SNDK**(wait), **ALAB**(buy-review, 회사 사실 변화 없어 유지).
- 순위: 국내 1 LG이노텍 -81.99%, 2 현대로템, 3 대한전선, 4 한국카본, 5 두산, 6 한화엔진, 7 미래에셋증권, 8 대우건설, 9 HD현대일렉트릭, 10 율촌화학.
  미국 1 NBIS -68.80%, 2 CRWV, 3 RKLB, 4 ALNY, 5 ARM, 6 WDC, 7 INTU, 8 INTC, 9 GLW, 10 MSTR.
- **카드 신설 제안 없음.** 율촌화학·INTU·MSTR 모두 매수 검토를 뒷받침할 새 회사 사실을 확인하지 못함. 하락률 순위는 가격 선별일 뿐 매수 근거가 아님.

## 메모
- 앱 코드·reviews/ 파일은 바꾸지 않음. 주문·매매 없음. 시트·GAS 변경 없음. 순태씨 알림 없음(합의 절차상 07:45 단계에서 처리).
- GuruFocus 기사는 열지 못함. NVDA 새 사실 1·2는 클로가 직접 읽은 회사 발표문(GlobeNewswire)·ABC 기사로 확인.
- 투자 자문 아님, 최종 결정은 순태씨.
