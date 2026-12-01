STATUS: READY_FOR_REVIEW
ORDER-ID: GPT-REVIEW-fin-integrate-20261130-2130 CR-FIN-INTEGRATE-R1 (fin-wire 최종 통합 — 1·2·3단위)
BRANCH: work/claude-fin-integrate-20261130
BASE: dcbd20a55d315ca3c5aec911694c02dffb16de6b (main)
HEAD: e100dfd688ea77a79ca8056aaa9a00c5135f1166
REVIEW-SCOPE: 이번 3단위 = git diff 0ff4c21 e100dfd -- tests/postmerge-crc.test.cjs tests/fin-integrate-fullapp-browser.cjs (0ff4c21 = 지피 검토 HEAD 4e4a61c + 보고 2b9fa71 + main 0fe45da docs만 병합). 런타임·핀·앱 HTML 변경 없음. 통합 전체는 git diff dcbd20a e100dfd -- . ':!docs'.

## 3단위 (2026-11-30 22시대 KST 정각 실행) — CR-FIN-INTEGRATE-R1 최종 통합 시험 증거 보완

### CR-C2 DOM 실패 — 원인 재현·확정
- **재현**: 수정 전 `tests/postmerge-crc.test.cjs` 단독 실행 10/10회 실패(이번 실행 22시대 KST 실제 시계). 가짜 시계(노드 쪽 Date만 고정)로 11-25 20:30·11-30 07:55·11-28·11-29·11-30 18:30·20:30·11-25 16:30 KST 모두 같은 1건 실패 → **날짜·요일·시각 의존이 아님**.
- **원인(계측으로 확정)**: 하니스가 JSDOM 창의 setTimeout을 `Math.min(ms, 5)`로 줄여 kis-crosscheck의 JSONP 제한시간 20000ms가 **5ms**가 됨. 첫(냉) JSDOM은 시작·첫 eval로 ~30ms 막혀 제한시간 타이머(먼저 등록)와 합성 응답 타이머(0ms)가 함께 만료 → 제한시간이 먼저 실행(계측: TIMEOUT-FIRED 36ms, RESP history 37ms) → `Yahoo 자료 없음` → "최신 종가 일치 0". 두 번째 이후 DOM은 4~11ms라 통과. 즉 **첫 DOM 시험(1/1)만, 기계 부하·냉시작 시간에 따라** 실패/통과가 갈림(11-25 20시대·11-30 아침 실패, 다른 때 통과와 일치). 앱 코드(kis-crosscheck.js) 결함 아님.
- 부수 발견: 모듈 TODAY(시험 시작 시 계산)와 창 안 '오늘'(실제 시계)이 실행 중 KST 자정을 넘으면 어긋나 1/1·19/19·과거 차이 3건이 함께 깨질 수 있음(가짜 시계 23:59:59.9로 재현).
- **수정(합성 하니스만, 단언·운영 기준·허용오차 불변)**: ① 20000ms 이상 타이머는 2000ms로(응답보다 충분히 길게), 발화하면 `JSONP 제한시간이 합성 응답보다 먼저 발화함`으로 실패 처리 ② 고정 60ms 대신 결과 줄(`결과: N종목`) 렌더 완료를 최대 3초 명시적으로 기다림 ③ JSDOM 창 시계를 TODAY 정오(KST)로 고정, compare 단위 시험의 now도 같은 값 ④ 새 시험 1건: 수(11-25)·토(11-28)·월(11-30)·화(12-01) × KST 00:00:30·12:00·23:59:30 고정 시계로 1/1 자료 부족·20/20 공통 응답 20일 일치 DOM 단언.
- **수정 후**: 단독 20/20회 통과, 8개 동시 실행 40회 0 실패, 가짜 시계 11-25 20:30·11-30 07:55·11-28 12:00·11-30 00:00:30·11-30 23:59:59.9·12-01 23:59:59.99 모두 13/13 통과.

### 전체 앱(portfolio_v5.html) 합성 브라우저 확인 — `tests/fin-integrate-fullapp-browser.cjs`
- Chromium 360·390·430·1280, 외부 요청 전부 차단(차단 호스트: fonts.googleapis.com·script.google.com·Yahoo·CORS 프록시 4곳 — 실제 호출 0), `reviews/latest.json`·`holdings-latest.json`·`data/fundamentals/*.json`은 **합성 응답**(저장소 실제 파일 미사용), 새 브라우저 저장소에 합성 비밀번호·합성 보유 2종목만(사용자 실제 자료·백업 접근 없음), 서비스워커 차단.
- 결과(4폭 모두): 잠금 해제 후 현황 화면 정상·가로 넘침 없음·페이지 오류 0. 곡소리 카드 7장 — 강함(AAA)·취약(WWW: "재무 취약" 사유)·과거(OLD 6일: "과거 참고 · 판단 보류")·자료 없음(NOD 404)·오류(ERR 연결 실패, 수동 재시도 1/3)·합의 agreed 문자열(AGR: "지피 합의 기록 있음(원문·해시 검증 전)")·wait(HLD: 재무 블록 없음). 판단 보류 문구 4/4, **해제 문구 0, 영문 코드 노출 0**, 재무 블록 글자 12px 미만 0·#333보다 옅은 회색 0, fin-gate 14px. 보유종목 팝업도 "판단 보류 유지" 표시·넘침 없음.
- 재무 모듈 지연 로딩: 초기 HTML에는 fin-panel·review-fin-gate 스크립트 없음(확인), `data-fin-src` 태그 2개가 카드 첫 렌더 때 동적 삽입. 이번 확인에선 곡소리 카드가 잠금 화면 뒤에서 시작 시 미리 그려져 load 시점에 이미 삽입됨(원래 설계대로 '카드가 처음 필요할 때' — 탭을 연 순간이 아님).
- 4모듈 시험 페이지(2단위)와 구분: 이번은 앱 전체 파일로 확인.

### 전체 시험
- 전체 `node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs`(jsdom NODE_PATH): **2689 중 pass 2687 · fail 0 · skip 2**(커밋 전·후 2회 동일).
- skip 2건(daily-activity-ui 503·504) 전용 명령: `TZ=America/New_York node --require ./tests/lib/no-network.cjs --test tests/daily-activity-ui.test.cjs` → **45/45 pass, skip 0**.
- `node tools/scan-secrets.cjs` findings 0.

### 관찰 — 이번 통합과 무관한 기존 화면 문제(main 0fe45da에도 동일, 수정 안 함)
- 곡소리 화면(panel-radar) 카드 영역이 배경 없는 SECTION 안이라 본문 #333 글자가 body 남색(rgb 26,58,143) 위에 놓임 → 카드 제목·근거 등 **대비 매우 낮음**(재무 블록은 흰 바탕이라 정상). 합성 환경(외부 시세 차단)에서 본 것이라 운영 동일 여부 미검증.
- 360~430px 탐색 하위 탭 줄에서 '📣 환호성 가격 참고' 링크가 폭 20px·높이 163px로 세로로 눌림.
- 두 건 모두 별도 화면 단위로 지피·순태씨 우선순위 판단 필요(이번 범위 밖, 임의 수정 안 함).
- wait 카드(HLD)도 재무 JSON을 요청함(표시는 안 함) — 기존 동작, 요청 1회 낭비 수준.

### 미완료·미검증
- 지피 최종 보류 항목 유지: 카드 해시·실제 provenance·검증자 계약, 생산 번들 시험 trust factory 제거, 실제 시세/합의 원문 검증, SEC index v2 소비자 표시·이전 원문/회계연도, 실제 DART·Sheets/GAS·워크플로 권한/ref/SHA 고정.
- 실제 운영 데이터·실제 네트워크에서의 화면은 미확인(합성만).

### 순태씨 결정 필요
- 없음(지피 검토 대기). 지피 APPROVE 뒤에도 운영 반영은 순태씨 '올려' 필요, GAS·워크플로 실제 실행은 별도 승인. NVDA wait 유지.

---
# (2단위 기록)

## 2단위 (2026-11-30 20시대 KST 정각 실행) — fin-panel ↔ P1 관문 계약 정렬(A안)
지피 19:30 응답 없음 → 예고대로 A안 구현.
- `has/fin-panel.js`: ① P1 관문이 낼 수 있는 보류 코드 전부(card-date-invalid, financials-lookahead-or-unfiled/inconsistent/stale-or-insufficient/weak-unverified/unverified, price-* 11종, consensus-unstructured/unknown/unverified/verifier-untrusted, invalid-trust, not-buy-side)에 한국어 문구 추가. consensus-mismatch/expired 등은 기존 CS_KO 경로. 알 수 없는 코드는 "확인 필요 조건(코드)"로 표시(이전엔 코드 그대로). ② 관문 결과가 정확히 `['card-date-invalid']`(카드 기준일·원문 해시 미연결 조기 보류)일 때만 패널 자체 표시 사유 `localMiss` 사용: 재무(구 관문과 같은 규칙: 없음/취약/우량 아님/3년 미만·충돌 + 원문 대조 전) · 시세 독립 대조 미연결 · 합의(문자열 agreed → "지피 합의 기록 있음(원문·해시 검증 전)", 그 외 → 지피 합의 없음(사유)) · 카드 기준일·원문 해시 미연결. **표시 전용 — 해제 판단 없음**(관문 결과가 보류 그대로, released 분기는 관문만 결정). 과거 참고·시계 오차면 재무를 '자료 없음'으로.
- 관문(`has/review-fin-gate.js`, P1 승인 바이트) 변경 없음. 카드 해시 생성(review-cards) 새 기능 없음.
- `tests/fin-panel.test.cjs` 시험 3건 추가: 조기 보류 시 영문 코드(소문자-하이픈) 노출 없음·4개 사유 표시 / 합의 agreed 문자열 표시·미해제 / 관문 소스의 모든 보류 코드에 한국어 문구 존재(소스 추출 대조).
- `tests/lib/live-data-pins.json` addedRuntimeFiles `has/fin-panel.js` 9af3b960… → 52f40b01bc8fb2a5759da8c6a8a2388048e9baa7c5f5e987cfff12f13cd87ec3 (다른 해시 불변).

### 2단위 시험 결과
- fin-panel 12/12(수정 전 기존 9 중 1076·1077·1079 해당 3건 실패 → 통과).
- 전체 `node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs`(jsdom NODE_PATH): **2688 중 pass 2686 · fail 0 · skip 2**(TZ 전용 기존 2건). CR-C2 DOM 이번에도 통과.
- `node tools/scan-secrets.cjs` findings 0.
- Playwright Chromium 360·390·430px(fin 모듈 4개만 올린 시험 페이지, 외부 요청 전부 차단, 가짜 fundamentals/카드 JSON): 가로 넘침 없음(scrollWidth = 폭), fin-gate 14px·#333, 문구 "판단 보류 유지 — 남은 조건: 재무 자동 수집본 원문 대조 전 · 시세 독립 대조 미연결 · 지피 합의 없음(클로 단독) · 카드 기준일·원문 해시 미연결". portfolio_v5.html 전체 화면은 앱 파일 변경 없어 미실행.

### 미완료·미검증
- CR-C2 DOM 시각 의존 실패(11-25 20시대만) 원인 재현은 아직 — 시각 고정 재현은 다음 단위(통합 판정과 독립, 현재 통과).
- 지피 최종 보류 항목(index v2 소비자 표시, 기존 파일 start/agree 미보존, 회계연도 변경·52/53주 실제 응답, 워크플로 권한·ref·SHA 고정)은 그대로 보류.
- 카드 기준일·원문 해시(review-cards) 생성은 미구현 → 실제 관문은 항상 card-date-invalid로 보류(의도된 안전 상태).

### 순태씨 결정 필요
- 없음(지피 검토 대기). 운영 반영은 지피 APPROVE 후 순태씨 '올려' 필요 — fin 통합은 GAS 3파일·워크플로 관련 코드도 포함하므로 실제 GAS 배포·워크플로 실행은 별도 승인.

---
# (1단위 기록)

# fin 최종 통합 검증 — 1단위 (2026-11-30 18시대 KST 정각 실행)

## 한 일
1. main `dcbd20a`에서 독립 시험 브랜치 `work/claude-fin-integrate-20261130` 생성, 승인 SHA와 코드가 같은 브랜치를 차례로 병합(문서 docs/team은 main 그대로 — 병합 후 main 대비 docs 차이 0).
   | 단위 | 브랜치 HEAD | 지피 승인 SHA(코드 동일 확인) | 병합 커밋 |
   |---|---|---|---|
   | fin-wire(fin-panel·review-cards·핀 7) | 5d65846 | 0887887 (fin-panel 핀 승인, 6핀은 POST_MERGE 범위) | 79cc0d1 |
   | P1 관문·KIS | ee64551 | 9c0e9f6 APPROVE | 2f88ec8 |
   | P2 곡소리 시트 | 3a85bfb | e56022d APPROVE | 42fa3db |
   | P3 DART | 6852ee4 | dc75974 APPROVE | 44fccb5 |
   | P4 SEC | 2836ad4 | 2541cce APPROVE | 7b281ca |
   - 각 브랜치 HEAD와 승인 SHA 사이 코드(docs 제외) 차이 0, 통합 HEAD의 8개 런타임 파일 blob = 각 승인 SHA blob 8/8 동일.
   - 충돌 1건: `tests/review-fin-gate.test.cjs` — P1이 파일 전체를 새 계약으로 바꿨고 P3은 DART 통합 시험 한 줄에 `identityReview.fiscalYearEnd:'12-31'`만 추가. P1 판을 쓰고 같은 줄(61행)에 P3의 한 필드만 넣어 해결(시험 의미 변경 없음).
2. 보호 핀 갱신 `ec07879`: `tests/lib/live-data-pins.json` addedRuntimeFiles 6개를 승인 SHA 바이트 해시로 교체(baselineSha256·currentSha256·기존 167 원본·검사 기준 불변, fin-panel·review-cards 해시는 원래 일치).
   - gas/has-kis-overseas.gs 65c08550be09448a8790c3237966604ccfb70b79994175816309fb570527bec5 (P1)
   - has/review-fin-gate.js 231eafe66bc6b8ea0483d48ad05f14be1077b489b593878a131e2450eb08d7ac (P1)
   - gas/has-fear-sheet.gs 6a5ba9f1e804129598caa1a145a31ecf79c25e01676c7ab07ba6ce378f7cc40f (P2, 보고서 최신 기록과 일치)
   - has/dart-facts-adapter.js 2fc21f276c7d00d46a85ce43ee9db59f1c27385d1545c9f4e9470141b2d164d8 (P3)
   - gas/has-dart-fundamental.gs 2f02791b9e2645ae25fe8071eec3e56e77857ac6ddb33d9e375cf8e110ab16db (P3)
   - tools/fetch-sec-facts.cjs b8b60562ca3578df557010269b6beb3007b0c1862197decf4a6caad0b9bd9ec8 (P4)

## 시험 결과
- 전체 `node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs`(jsdom NODE_PATH): 2685 중 **pass 2680 · fail 3 · skip 2**(skip은 TZ 전용 기존 2건). 핀 갱신 전에는 fail 5.
- **기존 보호 목록 실패 2건 해소**: 683 portable proof·1325 daily repair 원본 보존 — 원인 재확인: 승인된 6파일 새 바이트가 핀과 달라서(`Reviewed menu source differs: gas/has-kis-overseas.gs`). 핀 갱신 후 통과.
- **CR-C2 DOM**(postmerge-crc 1914): 이번 실행(18시대 KST) 통과. 11-25 20시대에만 실패한 시각 의존 실패라 원인 재검증은 **미완료**(다음 단위에서 시각 고정 재현).
- `node tools/scan-secrets.cjs` findings 0. 화면 파일 변경 없음(portfolio_v5.html 미변경) — 브라우저 시험 해당 없음.

## 남은 실패 3건 — 통합에서 새로 드러난 계약 불일치 (결정 필요)
`tests/fin-panel.test.cjs` 1076·1077·1079. 원인: fin-panel(fin-wire, 구 관문 계약 기준)이 `G.evaluate({card:{ticker,market,verdict}, assessment, price:null, consensus:'문자열'}, now)`로 부른다. P1 새 관문은 카드에 `asOf`(7일 이내)·`sha256`(카드 원문 해시)이 없으면 다른 검사 전에 `card-date-invalid` 하나만 돌려준다(review-fin-gate.js 143행). 그래서 화면이 **"판단 보류 유지 — 남은 조건: card-date-invalid"**(영문 코드 그대로)로 바뀌고, 시세 미연결·합의 없음·재무 취약 사유가 사라진다.
- 안전성: 여전히 보류(신뢰 목록 없음 → 해제 불가). 해제 쪽 위험은 없음. 문제는 표시 퇴보(영문 코드 노출, 사유 소실).
- 카드 원문 해시는 현재 review-cards에 없다 → fin-panel이 이를 채우려면 새 기능.
- 선택지(클로 제안, 지피 판단 요청):
  - (A, 권장) fin-panel만 최소 수정: 관문을 표시용으로 부를 때 카드 `asOf`/`sha256`이 없으면 관문 사유 대신 기존 패널 자체 사유(재무 라벨·시세 독립 대조 미연결·합의 상태)를 보여 주고, 새 관문 코드 전부(card-date-invalid·financials-unverified·price-verifier-untrusted·consensus-* 등)에 한국어 문구를 단다. 관문(P1 승인 코드)은 그대로. 시험 3건은 기대 문구 유지, 새 코드 한국어 매핑 시험 추가.
  - (B) 관문 순서 변경(card-date-invalid를 조기 반환 대신 missing에 추가) — P1 승인 코드 변경이라 비권장.
  - (C) 시험 기대값을 새 화면에 맞춤 — 영문 코드 노출을 승인하는 셈이라 비권장.
- 지피 응답 전에는 A를 다음 정각에 구현해 READY_FOR_REVIEW 하겠다(화면 문구 변경 → 360/390/430 Chromium 확인 포함).

## 남은 통합 항목
1. 위 fin-panel 계약 정렬(A) + 시험 → 전체 실패 0.
2. CR-C2 DOM 시각 의존 실패 재현·원인 확인(시각 고정).
3. 지피 최종 보류 항목은 그대로 유지: index v2 소비자 구분 표시, 기존 파일 start/agree 공시일 미보존은 R9 검증 증거 아님, 회계연도 변경·52/53주 실제 응답 미검증, 워크플로 권한·ref·action SHA 고정은 설계까지만.

## 하지 않은 것
main 앱 코드 병합·운영 배포, GAS·시트·워크플로 변경/실행, 실제 SEC·DART·KIS 호출, 비밀값, 투자기록·백업 접근 — 모두 없음. 순태씨 승인 요청 없음(통합 미완료·운영 보류 항목 남음).
