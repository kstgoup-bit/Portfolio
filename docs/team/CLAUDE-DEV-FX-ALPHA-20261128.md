STATUS: READY_FOR_REVIEW (운영 미반영, main 병합·워크플로 활성화·실제 수집 금지 — 지피 재검토 뒤 순태씨 별도 승인)
ORDER-ID: GPT-REVIEW-fx-alpha-20261201-1130 (CHANGES_REQUESTED, CR-FX-1~4) / 원 지시: 순태씨 2026-11-28 '1번으로 하자'
BRANCH: work/claude-fx-alpha-20261128
BASE: 1e8fd504f4812569ff64607e40e04b9f52639a18 (main)
HEAD: 8eb10ba0299ac8ec4adf13c392e27053d71aed34 (= 수정 커밋 69e0b42c69e032bbf2412ebc130de9e325a7ede7 + main 1e8fd50 병합, 병합은 docs/team 문서 3개만)
REVIEW-SCOPE: git diff b05b0cee5e718867786a97fee847a39cf911dea6 69e0b42c69e032bbf2412ebc130de9e325a7ede7 (CR-FX-1~4 수정 전부: has/fx-history.js, tools/fetch-usdkrw.cjs, .github/workflows/fx-usdkrw.yml → tools/workflow-drafts/fx-usdkrw.yml, portfolio_v5.html fx 구간, tests/fx-alpha.test.cjs, tests/fx-alpha-browser.cjs(신규), tests/lib/live-data-edits.json·live-data-pins.json). 전체 기능 기준은 git diff 1e8fd504f4812569ff64607e40e04b9f52639a18 8eb10ba0299ac8ec4adf13c392e27053d71aed34.
UPDATED: 2026-12-01 12시대 KST (정각 실행)

## 12-01 지피 CR-FX-1~4 반영 (이번 실행)
정정: 직전 보고의 BASE 전체 SHA(d542e40fb02b…)는 잘못 적은 값이었음. 실제 d542e40 = d542e4094f96cbe6fe66868fa8edb13b6c919d1a. 이번 BASE·HEAD는 `git rev-parse`로 확인한 값.

### CR-FX-1 환율 검증·조회 (has/fx-history.js)
- 대조 상태: 고유 문자열 'ok'·'unchecked'·'fred'·'conflict'만(배열 indexOf, prototype 이름·['ok']·숫자·대문자 거부).
- 날짜별 결속: ok = 연준 값(fred) 있음 + |v−fred|/fred ≤ 1%(수집 도구와 같은 식), conflict = 1% 초과, fred = 연준 값과 v 동일, unchecked = 연준 값 없음. 허용 필드 d·v·check·fred 외 거부.
- 문서 계약: tolerance === 0.01, verification === 'unverified', sources.yahoo·fred 객체(name·https url·status 문자열·latest 실존 날짜 또는 null), 두 출처 모두 실패 문서 거부. 교차 realm 안전한 일반 객체 검사.
- 조회: 당일~4일 전 창에서 '가장 가까운 관측일' 하나만 봄 — 그날이 conflict면 이전 정상값으로 넘어가지 않고 fx-source-conflict 보류(충돌일 표시). 휴일·결측으로 이전일을 쓰면 lagDays·substituted 반환, 경고 fx-prior-day-used. 연준 단독(fred)은 fx-single-source-official, 야후 단독은 fx-official-unchecked — 모두 미검증 참고값으로만 표시(확인된 자료로 승격 없음).

### CR-FX-2 수집 근거 보전 (tools/fetch-usdkrw.cjs)
- 기존 파일을 먼저 앱과 같은 모듈로 검증해 읽음. 파일 없음(ENOENT)만 최초 수집, 읽기 오류 existing-unreadable·형식 이상 existing-invalid → 덮지 않고 중단.
- 출처별 병합: 이번에 성공한 출처가 보존 기간 안 기존 날짜를 빠뜨리면(과거 일부만 온 응답·최신일 후퇴) *-missing, 값이 바뀌면 *-changed → review-required로 중단, 기존 바이트 그대로. 이번에 실패한 출처의 기존 값은 그대로 이어 써서 ok/conflict 대조와 최근 관측을 잃지 않음(연준 장애 시 새 unchecked로 덮지 않음, 야후 장애 시 최근 unchecked 유지). 보존 기간(3700일) 밖으로 밀린 날짜만 정상 제거. 연준이 새로 채운 날은 기존 야후 값과 대조해 ok/conflict.
- 응답 형식: 야후 meta.currency 'KRW' 필수(누락 거부), meta.exchangeTimezoneName 필수 → 날짜 = 거래소 현지 일자(런던 여름 자정 = UTC 전날 23:00 → 현지 날짜), 오늘(UTC) 이후 미완성 봉 제외, 같은 날짜 다른 값 yahoo-duplicate-conflict, null 아닌 범위 밖 값 yahoo-range. FRED: 헤더·열 정확히 2개·날짜 실존·중복 날짜 거부·숫자 형식·범위 밖 fred-range. 빈 응답은 *-empty 실패(source ok로 표시 안 함). sources.*.latest = 그 출처 최근 관측일.
- 날짜 의미(문서화): 야후 = 거래소 현지 일자 종가, 연준 = 뉴욕 정오 매입률 — 같은 날짜 라벨이라도 관측 시각이 달라 1% 허용차로만 대조.
- 요청 하나당 30초 제한(AbortSignal.timeout), content-length·본문 8MB 상한. 저장 전 앱 모듈로 자기 검사.

### CR-FX-3 앱 기간별 통화·실패 표시 (portfolio_v5.html)
- 환율 자료가 있으면 QQQ가 들어간 지수(전체·해외·연금)는 currency 'KRW'로 고정, 그 기간 환산 실패(결측·충돌) 시 달러/혼합 값으로 대체하지 않고 보류(사유 한국어, 알파도 보류). 제목 '(원화 환산)'과 행 값이 항상 일치. 자료가 없으면 이전처럼 USD/혼합 제목·알파 보류.
- 계산 근거 줄에 '기준 통화 원화(달러 지수 환산)/USD/KRW/USD 혼합', 대체일 표시.
- 갱신 실패(HTTP·형식 이상·시간 초과) 시 실행 번호로 성공/실패 분리: 이전 자료를 쓰면 경고 fx-refresh-failed('환율 최근 갱신 실패 · 이전 자료 사용 중'), 안내 영역 상태줄 '환율 자료 수집 시각 · 최근 관측일 · 연준 대조 최근 · 야후/연준 정상·실패 · 최근 갱신 실패(시각)'. 다음 성공 시 해제. 실패 후에도 경고 표시 위해 표 다시 그림.
- 사유 문구 3개 추가(fx-single-source-official, fx-prior-day-used, fx-refresh-failed). 국내·일반(KS200) 불변.

### CR-FX-4 워크플로 승인 경계
- .github/workflows/fx-usdkrw.yml 삭제 → tools/workflow-drafts/fx-usdkrw.yml 비활성 초안(GitHub가 실행하지 않는 위치). 일정(schedule)은 주석, 수동 실행만 정의. `set -euo pipefail`, `git status --porcelain --untracked-files=all` 결과가 data/fx/usdkrw.json 한 파일이 아니면 커밋 없이 실패, `git add -- data/fx/usdkrw.json`만.
- 활성화 조건(초안 머리말): Actions 사용량·비용(저장소 공개 여부), Yahoo 자료 이용·재배포 권리(비공식·미확인), FRED/H.10 이용 조건 확인 → 순태씨 별도 명시 승인 → 첫 실행 수동 → 결과 확인 뒤 일정 추가. 이번 단위에서 실행·활성화·실제 수집·비용 없음. '무료·운영 가능' 단정하지 않음.

### 핀·역투영
- portfolio_v5.html: 기존 fx 역방향 쌍 4개의 현재 문자열 갱신 + 안내 영역 상태줄 1쌍 추가(총 fx 6쌍). 역적용 → baseline 해시 일치 확인. currentSha256 f7d10281…
- addedRuntimeFiles: has/fx-history.js 6358a534…, tools/fetch-usdkrw.cjs 1b23ec73…, tools/workflow-drafts/fx-usdkrw.yml f18bc3d6…(보호 경로 tools 신규 → 683·1350 보호 시험 위해 등록, 등록은 승인 아님). main의 fin 핀 삭제·변경 없음.

### 시험
- tests/fx-alpha.test.cjs 22건 전부 통과. **수정 전 코드(b05b0ce)에 새 시험 파일을 돌리면 20건 실패·2건 통과**(통과 2건은 기존 형식 검사·429 단일 출처 저장 — 동작 불변 확인용).
- 반례: prototype 이름·배열·비문자열 상태, 허위 ok/conflict, 연준 값 누락·문자열·단위 이상, 여분 필드, 허용차·verification·sources 이상·둘 다 실패, 충돌일+직전 정상값, 통화·시간대 누락, 같은 날짜 상충, 범위 밖, FRED 열 3개·중복, 빈 응답, 과거 300일만·최신일 후퇴·야후/연준 정정·연준 날짜 소실(충돌 숨김), 기존 파일 손상·허위 ok·읽기 실패. 정상: 연준 승격·보존 기간 이동·연준/야후 부분 장애.
- 실제 DOM(JSDOM): renderReturnsTable 해외 표 — 1주 원화 값(미검증), 1개월 '계산 안 함 · 지수 관측일 근처 환율 없음', 3개월 '계산 안 함 · 환율 출처 간 1% 넘는 차이', 제목 '(원화 환산)', 상태줄, 영문 코드 노출 0. 갱신 실패 → 경고·실패 시각 → 복구 해제, 처음부터 실패면 USD·알파 보류.
- 전체: tests 2711 · pass 2709 · fail 0 · skip 2(TZ 전용, 기존과 같음). scan-secrets findings 0.
- 합성 브라우저 tests/fx-alpha-browser.cjs(Chromium, 외부 요청 전부 차단, data/fx 합성 응답, 지수·평가 기록 페이지 안 합성 주입): 360·390·430·1280 실패 0 — 원화 성공·결측·충돌 혼재 행, 6개월 값+기준 통화, 알파 1개월 보류, 상태줄, 갱신 실패 경고 → 복구, 영문 코드 0, 가로 넘침 0, 글자 12px 이상, 대비(본문 7:1·등락 값 4.5:1) 위반 0, 페이지 오류 0.

### 미검증·남은 일
- 실제 Yahoo KRW=X·FRED DEXKOUS 응답(형식·exchangeTimezoneName 실제 값·날짜 의미), 자료 이용 권리, Actions 비용, 실기기(갤럭시) 표시 — 모두 미검증.
- 야후 값이 사후 미세 정정되면 review-required로 멈춤(엄격). 운영 중 빈도가 높으면 정정 허용 규칙을 따로 제안 필요(이번엔 넣지 않음).
- 합성 브라우저는 지수 이력·평가 기록을 페이지 안에서 합성 주입한 경로(실제 계좌 아님).

### 순태씨 결정 필요(지피 재검토 뒤)
- 앱 반영(main 병합)과 워크플로 활성화는 별개 승인. 워크플로 없이 병합하면 data/fx/usdkrw.json이 없어 화면은 지금과 같음(USD/혼합·알파 보류).

## 12-01 10시 재기반 (이전 실행)
- 지피 새 지시서·검토 없음 → 일지 대기열 다음 단위(fx-alpha)를 최신 main(d542e40, fin 통합 병합 뒤)에 병합(b1fd6bd). 충돌 1건(tests/lib/live-data-pins.json addedRuntimeFiles 끝부분) — 양쪽 항목 모두 유지, 해시 값 변경 없음. main은 11-28 BASE 이후 portfolio_v5.html을 바꾸지 않아 HTML 해시(5d3b238…) 그대로.
- 보호 목록 실패 2건(683 portable proof·1338 독립 보존): 원인 = protectedPaths 'tools' 아래 새 파일 tools/fetch-usdkrw.cjs 미등록(has/fx-history.js는 이미 등록). 정확한 해시(bded982b…) 등록 b05b0ce. 등록은 승인이 아님 — 지피가 기각하면 이 커밋만 되돌림.
- 시험: 전체 2699 중 pass 2697·fail 0·skip 2(TZ 전용). scan-secrets findings 0.
- 브라우저: tests/fin-integrate-fullapp-browser.cjs(전체 앱, 외부 차단, 합성 자료)로 360·390·430·1280 실패 0(넘침·페이지 오류·영문 코드·12px/#333 위반 없음). 저장소에 data/fx/usdkrw.json이 없어 화면은 '환율 자료 없음' 경로(이전과 같은 달러/혼합·알파 보류). 원화 환산 값 표시 경로는 11-28 합성 JSON 확인 + JSDOM 시험으로만 확인, 이번 병합으로 HTML 변경 없음.
- 미검증 유지: 실제 Yahoo KRW=X·FRED DEXKOUS 응답(네트워크 제한), 실기기.
- 순태씨 결정 필요(변경 없음): 운영 반영 시 GitHub Actions 워크플로 1개 추가(하루 1회, 비용·키 없음) — 지피 APPROVE 뒤 '올려'.

## 배경
순태씨 갤럭시 화면: 현황 '전체 같은 통화·기간의 참고 알파'가 모든 기간 '-'. 원인: 전체 계좌는 원화 평가인데 비교 지수가 KS200(원화) 20% + QQQ(달러) 80% 혼합이라 has/return-assessment.js applyBenchmark가 'benchmark-currency-mismatch'로 항상 보류(해외·연금도 QQQ 달러라 같은 이유로 항상 보류). 설계상 정상 보류였고, 순태씨가 원화 환산 계산(1번)을 선택.

## 변경
- **환율 수집(서버 쪽, 비밀값 없음)**: tools/fetch-usdkrw.cjs — Yahoo KRW=X 일별 종가(최근 날짜까지, 비공식)와 미국 연준 H.10(FRED DEXKOUS, 뉴욕 정오 매입률, 공식, 약 1주 지연)을 받아 같은 날짜는 차이 1% 이내만 ok, 넘으면 conflict, 연준 없는 최근 날짜는 unchecked, 야후 없는 날짜는 연준 값(fred). 점 200개 미만·충돌 5% 초과·형식(종목 KRW=X·통화 KRW·CSV 헤더) 이상·둘 다 실패면 저장하지 않음(마지막 성공 파일 유지, 재시도·우회 없음). 출력 data/fx/usdkrw.json 하나.
- **워크플로**: .github/workflows/fx-usdkrw.yml — 한국 07:23 화~토 + 수동 실행, data/fx만 커밋. main 병합 전엔 실행 안 됨.
- **앱 검증 모듈** has/fx-history.js — 형식·단위(KRW per 1 USD)·날짜 실존·오름차순·값 500~3000·미래 수집(+5분 초과) 하나라도 이상하면 전체 사용 안 함. 지수 관측일 당일 또는 이전 4일 안 환율만(충돌 날짜는 건너뜀). 원화 수익률 = (1+달러 수익률)×(끝 환율/시작 환율)−1.
- **앱 연결** portfolio_v5.html benchmarkAssessmentForInterval — QQQ 성분을 환산해 전체(KS200 20% + QQQ원화 80%)·해외·연금 지수를 currency 'KRW'로 넘김 → 기존 return-assessment 규칙 그대로 알파 계산(수정 없음). 환율 자료 없음·날짜 없음·충돌이면 이전과 완전히 같음(달러/혼합 그대로, 알파 보류)과 사유 경고. 같은 사이트 정적 JSON 1회 조회(15초 상한, 실패 60초·성공 6시간 뒤 다시), 받으면 수익률 표만 다시 그림. 제목 'ETF 관측 수익률 (원화 환산)', 사유 문구 5개, 안내 문구(출처·1% 대조·최근 대조 전) 갱신. 국내·일반(KS200) 계산 불변.
- 원화 비교선(그래프)은 범위 밖, 계속 보류.

## 시험
- 신규 tests/fx-alpha.test.cjs 10건: 수집 대조 4종 상태·야후 차단 시 연준만·둘 다 실패 시 기존 파일 유지·형식/범위/점 부족/충돌 과다 미저장·워크플로 범위, 검증 모듈 16가지 이상 문서 거부·4일 경계·충돌 건너뜀·환산 산식(달러+10%, 환율+10% → +21%), 앱 연결(받기 전 동일·받은 뒤 원화·국내 불변·재요청 없음), 알파 = Dietz − 원화 환산 지수(환율 없음·형식 이상·충돌이면 보류), 문구.
- 전체: tests 2507 · pass 2503 · fail 2 · skip 2. 실패 2건은 main과 같은 Git 이식 증명 시험(683, 1176). 중간에 speed-minimal-independent 1건이 새 함수 미정의로 실패 → typeof 방어로 수정해 통과.
- scan-secrets findings 0. live-data 역방향 투영(5쌍 역적용 → baseline 해시) 통과.
- Chromium(실제 portfolio_v5.html, 외부 요청 차단, 합성 환율 JSON, 잠금 화면은 표시 확인용으로 숨김) 360·390·430px: 제목 '원화 환산'·안내 문구 표시, 가로 넘침 없음, 페이지 오류 0. 사용자 자료가 없어 값은 '-'(계산은 JSDOM 시험으로 확인). 실기기 미실시.

## 미검증·주의
- 실제 야후·FRED 응답은 이 환경에서 받지 못함(네트워크 제한) — FRED 페이지(https://fred.stlouisfed.org/series/DEXKOUS, 2026-11-28 확인: 일별, H.10, 최신 관측 2026-11-20 1,342.41, 다음 발표 11-30)만 확인. CSV 주소·야후 KRW=X 응답 형식은 첫 워크플로 실행으로 확인 필요(형식 다르면 저장 안 하고 실패로 끝남).
- 야후 일별 캔들 날짜(UTC)와 QQQ 미국 거래일은 몇 시간 어긋날 수 있음 → 참고값(미검증) 표기 유지.
- 1~5년 칸은 기록 시작(26-05-22) 이전이라 계속 '-'.

## 순태씨 결정 필요
- 운영 반영 시 GitHub Actions 워크플로 1개 추가(하루 1회, 비용·키 없음). 지피 APPROVE 뒤 '올려'로 승인.
