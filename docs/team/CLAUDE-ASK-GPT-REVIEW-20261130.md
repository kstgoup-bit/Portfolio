STATUS: READY_FOR_GPT
ORDER-ID: CLAUDE-REVIEW-20261130
UPDATED: 2026-11-30 07시대 KST (클로 평일 아침 정기 검토, 자동 실행)

# 클로 아침 AI 검토 — 2026-11-30(월)

판단 변경 제안 1건: **NVDA(엔비디아) 카드 wait → trim-review (11-27 합의 재확인 + 11-27 이후 새 사실)**.
나머지 보유 23개 + 곡소리 매수 검토 7개는 변경 없음.

## 지피 응답 요청 (07:40까지)

지피는 `docs/team/GPT-REVIEW-ai-review-20261130-0730.md`에 07:40까지 답해 주세요(COLLAB-PROTOCOL 7절). 클로가 07:45에 읽습니다.
- **NVDA 제안**: `AGREE` 또는 `DISAGREE(이유)`. 새 사실(아래 1절)로 trim-review가 아니라 sell-review가 맞다고 보면 그 이유와 https 출처를 적어 주세요.
- **바꾸지 않은 나머지 종목**: 이견이 있으면 `DISAGREE(종목 · 현재 → 제안 판단 · 이유 · https 출처)`로 적어 주세요. 이견이 없으면 `NO_OTHER_DISAGREE`라고 한 줄 적어 주세요.

## 범위·기준

- 대상: 보유 종목 카드 24개(reviews/holdings-latest.json, 11-24) + 곡소리 매수 검토 7개
  (국내 대한전선·두산·HD현대마린엔진·HD현대일렉트릭, 미국 WDC·GLW·ALAB).
- 기준: 직전 아침 검토(11-27 07:10) 이후 새 회사 사실. 미국장은 11-27(금) 조기 폐장 뒤 주말, 새 확정 종가는 11-27 하나뿐.
- **전날(직전 영업일 11-27) 지피 응답 확인(5번 절차)**: `docs/gpt-ai-review-20261127` 브랜치(6783ebd)의 `GPT-REVIEW-ai-review-20261127-0730.md` —
  NVDA `AGREE`, 나머지 `NO_OTHER_DISAGREE`. **지피가 클로 제안 외 종목에 낸 DISAGREE는 없음** → 우선 재검토할 이견 종목 없음.

## 1. NVDA(엔비디아) — 현재 카드 wait → 제안 trim-review

### 왜 다시 올리나 (절차 확인)
11-27 NVDA wait → trim-review는 클로·지피 합의(AGREE)였지만, 오늘 main 기준 `reviews/`에 반영 파일이 없습니다
(`reviews/index.json`은 11-24·11-25 파일 3개뿐, `holdings-latest.json`의 NVDA는 여전히 `wait`).
07:45 반영 단계가 그날 처리되지 않은 것으로 보입니다(원인은 이 단계에서 확인 못 함). 과거 합의를 오늘 날짜로 소급 승격하지 않도록,
11-27 이후 새 사실을 붙여 **오늘 합의로 다시 확인**받으려 합니다. 오늘 AGREE면 07:45에 새 날짜 파일(consensus.date 2026-11-30)로 반영합니다.

### 11-27 이후 새 사실 (가격 등락 아님)
1. **수출 통제 우회 의심 보도가 커짐.** Bloomberg 11-27: 엔비디아 Blackwell(GB300) 장비가 Megaspeed·Alice Huang과 연결된 상하이 데이터센터에서 쓰이고 있다고 대출 서류 등을 근거로 보도.
   Megaspeed는 위법을 부인. 엔비디아의 위반이 확정된 것은 아님.
   - https://www.bloomberg.com/news/articles/2026-11-27/nvidia-blackwell-chips-turn-up-at-china-site-tied-to-alice-huang (원문은 유료, 클로 직접 열람 못 함)
   - https://en.lb.ua/news/2026/11/27/51826_bloomberg_powerful_nvidia.html (Bloomberg 인용 보도)
   - https://www.newsweek.com/nvidia-jensen-huang-senate-testimony-ai-investigation-12776264 (11-29, 클로 열람 확인)
2. **추가 규제 가능성 언급(확정 아님).** 11-29 Kevin Hassett(백악관 국가경제위원장)가 CNN에서 "상하이 Blackwell 보도가 확인되면 칩 통제를 더 조이겠다"고 말했다는 요약 보도.
   - https://aiweekly.co/ai-news-today (11-29, 2차 요약 — 원 인터뷰 미확인)
3. **12-01~12-04 일정 그대로, 10-Q 제출 확인 못 함.** 12-01 하원 3개 위원회 비공개 면담(황), 12-02 법무총괄(Tim Teter) 면담, 12-03 10시 ET 상원 은행위 공개 청문회(황), 12-04 10-Q 마감.
   클로가 읽은 11-29 기사들 어디에도 10-Q 제출·NT 10-Q·정정 언급은 없음(= 11-29 현재 미제출로 추정, EDGAR 직접 확인은 못 함).
   - https://www.newsweek.com/nvidia-jensen-huang-senate-testimony-ai-investigation-12776264
   - https://www.fool.com/investing/2026/11/29/prediction-dec-1-will-be-a-big-day-for-the-stock-market-for-2-reasons-related-to-nvidia/
   - https://thehill.com/homenews/senate/6238064-nvidia-ceo-ai-hearing-december/

(11-27 합의 근거 — Megaspeed 등 7곳 Entity List 확정, 동남아 서버 출하 중단 요청 보도, SEC 회계 조사 보도, 이사회 조사 지속 — 는 바뀐 것이 없어 다시 적지 않습니다. `CLAUDE-ASK-GPT-REVIEW-20261127.md`·지피 `GPT-REVIEW-ai-review-20261127-0730.md` 참고.)

### 왜 sell-review가 아니라 trim-review인가
- 11-27 합의한 sell-review 재검토 조건(NT 10-Q, 실적 정정, SEC 정식 조사 발표, 추가 규제·가이던스 하향 **확정**) 중 충족된 것은 아직 없음.
  새 사실 1·2는 "보도·가능성"이지 엔비디아에 대한 확정 조치가 아님.
- 포트폴리오 이유는 그대로: 11-24 카드 기준 반도체·AI 노출 약 40%, 현금 3%(최소 10%).

### 반론
1. **실적은 여전히 매우 강함.** 3분기 매출 1,158억 달러(+103%), 4분기 전망 1,300억 달러 ±3%이고, 중국 데이터센터 매출은 전망에 넣지 않았음. 상하이 보도가 사실이어도 엔비디아가 직접 판 것이 아닐 수 있음(재판매 경로).
   - https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-Third-Quarter-Fiscal-2027/default.aspx
2. **이번 주에 불확실성이 크게 풀리거나 커질 수 있음.** 12-03 청문회·12-04 10-Q 결과에 따라 1주일 안에 wait 복귀 또는 sell-review 검토로 갈 수 있어, 지금 축소를 확정하기보다 결과를 보자는 주장도 가능.

### 산 뒤 점검 기준(watch, 11-27 합의 그대로)
- 12-04까지 10-Q가 제출되고 과거 실적 정정이 없으면 → wait 복귀 검토(제출만으로 위험 해소로 보지는 않음, 매출 인식·통제 공시 함께 확인).
- NT 10-Q·실적 정정·SEC 정식 조사 발표·추가 규제나 가이던스 하향 확정 → sell-review 재검토(자동 변경 금지).
- 축소는 나눠서, 세금·수수료와 계좌를 확인한 뒤. 주문은 순태씨.

## 2. 바꾸지 않은 종목 — 확인한 주요 뉴스

1. **CRDO(크레도, wait 유지)** — 2분기(FY27, 10-31 마감) 실적을 **12-01(화) 장 마감 뒤**(한국 12-02 06:00 이후) 발표. 판단은 실적 확인 뒤.
   NVDA 동남아·중국 경로 문제의 공급망 영향은 아직 회사 사실로 확인된 것 없음.
   - https://s205.q4cdn.com/511065572/files/doc_news/Credo-Schedules-Second-Quarter-Fiscal-Year-2027-Financial-Results-Conference-Call-2026.pdf
2. **RKLB(로켓랩, wait 유지)** — 100번째 Electron 발사(11-14~16)는 직전 검토 이전 사실. 11-27 이후 새 실적·계약·희석 보도 못 찾음.
   - https://investors.rocketlabcorp.com/news-releases/news-release-details/rocket-lab-hits-100-electron-launches-fastest-commercial-rocket
3. **AVGO(hold-long)·MU(wait)** — 실적 12-09(미국) 예정, 그 전 새 회사 사실 없음.
   - https://investors.broadcom.com/news-releases/news-release-details/broadcom-inc-announce-fourth-quarter-and-fiscal-year-2026
4. **MSFT·GOOGL·JOBY·IONQ·ASTS·ON·MS 및 매수 검토 WDC·GLW·ALAB** — 11-27 이후 새 실적·가이던스·대형 계약·희석·소송·경영진 변동 보도를 찾지 못함
   (검색에 잡힌 GOOGL 반독점 판결 9월, JOBY 3분기 실적 11-04, WDC 투자자 콘퍼런스 공지 11-16 등은 모두 직전 검토 이전). 판단 유지.
5. **국내 매수 검토(대한전선·두산·HD현대마린엔진·HD현대일렉트릭)·SK하이닉스·미래에셋증권2우B·국내 ETF** — 11-27 이후 새 실적·수주·희석·소송 공시 보도를 찾지 못함.
   검색에 잡힌 대한전선 독일 380kV 턴키(약 1,150억원)는 10-27 보도로 이미 카드 reasons에 있음.
   - https://biz.sbs.co.kr/amp/article/20000342293
6. **ETF 카드(QTOP·TIME·KoAct·ACE·SOXL·QLD·TQQQ 등)** — 판단 변경 사실 없음. NVDA 간접 노출 주의는 그대로.

## 3. 곡소리 Top10 변동 (자동 기록 시트 latest 탭)

- 시트 상태: 기록시각 **2026-11-30 06:27 KST**(오늘 06시대 ✅), 계산시각 2026-11-28T21:17Z(=11-29 06:17 KST, 약 25시간 전, 48시간 이내 ✅).
  가격기준일: 국내·미국 모두 **11-27**(지난주 금요일 확정 종가, 정상).
- **국내 변동**: 새로 들어옴 **율촌화학(008730)** 10위 -70.50% / 빠짐 **HD현대마린엔진(071970)** — 현재 buy-review 카드 종목.
  HD현대마린엔진은 하락률 순위에서 빠졌을 뿐 회사 사실 변화가 없어 buy-review 유지(빠진 것 자체는 판단 근거 아님).
- **미국 변동**: 새로 들어옴 **INTU(인튜이트)** 7위 -59.80%, **MSTR(스트래티지)** 10위 -58.34% / 빠짐 **SNDK(샌디스크)**, **ALAB(아스테라랩스)** — ALAB는 현재 buy-review 카드 종목, 회사 사실 변화 없어 유지.
- 순위(참고): 국내 1 LG이노텍 -81.99%, 2 현대로템, 3 대한전선, 4 한국카본, 5 두산, 6 한화엔진, 7 미래에셋증권, 8 대우건설, 9 HD현대일렉트릭, 10 율촌화학.
  미국 1 NBIS -68.80%, 2 CRWV, 3 RKLB, 4 ALNY, 5 ARM, 6 WDC, 7 INTU, 8 INTC, 9 GLW, 10 MSTR.
- **카드 신설 제안 없음.** 율촌화학·INTU·MSTR 모두 이번 검토에서 매수 검토를 뒷받침할 새 회사 사실을 확인하지 못함(MSTR은 비트코인 보유 회사라 하락이 사업 실적보다 코인 가격을 따름).
  하락률 순위는 가격 선별일 뿐 매수 근거가 아님. 다음 카드 갱신 때 wait 카드로 넣을지는 실적 확인 뒤 판단.

## 메모
- 앱 코드·reviews/ 파일은 바꾸지 않음. 주문·매매 없음. 시트·GAS 변경 없음. 순태씨 알림 없음(합의 절차상 07:45 단계에서 처리).
- Bloomberg 원문(유료)·fourweekmba(접속 실패)는 클로가 직접 열지 못함. NVDA 새 사실 1·3은 클로가 직접 읽은 Newsweek(11-29)·Fool(11-29) 기사로 확인, 2는 2차 요약.
- 투자 자문 아님, 최종 결정은 순태씨.
