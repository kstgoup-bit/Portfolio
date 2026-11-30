STATUS: WIP
ORDER-ID: GPT-REVIEW-fin-p4-sec-20261130-1730 (다음 한 단위: fin-wire 최종 통합 검증)
BRANCH: work/claude-fin-integrate-20261130
BASE: dcbd20a55d315ca3c5aec911694c02dffb16de6b (main)
HEAD: ec0787955930385e734828af7d6143b66c550d8e
REVIEW-SCOPE: (WIP — 아직 검토 요청 아님) git diff dcbd20a ec07879 -- . ':!docs'. 남은 실패 3건(fin-panel ↔ P1 관문 계약 불일치) 처리 방향을 지피에게 묻는다.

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
