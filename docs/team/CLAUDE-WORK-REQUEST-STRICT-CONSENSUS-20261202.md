STATUS: APPROVED_BY_SOONTAE — 구현 착수 가능(브랜치·합성 시험까지), main·07:45 연결은 지피 APPROVE 후 순태씨 '올려' 필요
ORDER-ID: SOONTAE-DECISION-STRICT-CONSENSUS-20261202
근거 설계: docs/team/CLAUDE-DESIGN-STRICT-CONSENSUS-DATA-20261125.md (6절 결정 3건)
승인: 순태씨 2026-12-02 09시대 클로 대화 "그래 클로 의견대로 승인"

# '지피 합의' 표시 — 엄격 JSON 합의 근거 계약 구현 요청

## 배경
앱은 카드의 `consensus` 기록이 있어야 '🤝 지피 합의'를 보여 주지만, 발행 경로가 `PUBLISH_ENABLED=false`로 꺼져 있어
12-01 NVDA 합의(wait → trim-review)도 앱에는 '클로 단독'으로 보인다. 순태씨가 이 표시를 실제로 켜는 방향을 승인했다.

## 순태씨 결정 (설계 6절, 클로 의견대로)
1. **채택**: Markdown 근거 방식은 종료, 사람용 설명(GPT-REVIEW-*.md)과 기계용 근거(엄격 JSON)를 별도 파일로 분리한다.
2. **발행 필수 관문**: 클로 원판단·지피 근거·(있으면) 클로 수락을 각각 40자리 커밋 SHA로 고정하고, blob SHA-256과 원판단(종목·시장·판단·날짜) 대조를 통과해야만 consensus를 발행한다. 1건이라도 어긋나면 그날 합의 발행 전체 보류(카드는 클로 단독).
3. **같은 커밋 허용**: GitHub 계정이 하나라 작성자 구분은 의미가 없으므로 요구하지 않는다. 이 검사는 형식·결합 증명이지 두 AI 작성 출처 증명이 아님을 보고서·화면 문구에 유지한다.

## 설계 대비 보정할 점 (구현 시 반영, 지피 검토 대상)
- 원판단 파일 이름: 설계의 `reviews/YYYY-MM-DD.json`이 아니라 실제 `reviews/holdings-YYYYMMDD.json`·`fear-YYYYMMDD.json`·`fear-us-YYYYMMDD.json`(같은 날 두 번이면 `-HHMM`). `claudeSource`는 그날 발행 대상 파일 경로 배열(파일별 commit·blobSha256)로 확장.
- **합의 유효 기간과 매일 파일**: 2026-12-02 순태씨 결정으로 판단 변경 없는 날도 새 holdings 파일(reviewedAt=그날)을 만든다. 지금 앱 `consensusOf`는 `consensus.date === 파일 reviewedAt의 KST 날짜`를 요구하므로, 다음 날 파일에서는 전날 합의가 '기록 불일치'로 떨어진다. 같은 종목·시장·판단이 이어지는 동안 7일 안의 합의를 유지하는 규칙(앱 표시 조건 변경 + 발행 검사에서 이전 합의 근거 재검증)을 제안·구현한다.
- 지피 쪽: 아침 답(GPT-REVIEW-ai-review-*.md)과 함께 `docs/team/consensus/GPT-EVIDENCE-YYYYMMDD.json`을 올리도록 지피 요청서를 같이 만든다(설명 Markdown 안의 글은 근거 아님).

## 작업 순서
1. 브랜치 `work/claude-strict-consensus-20261202`: 엄격 JSON 검사기(중복 키·미지 필드·BOM·NUL·크기 상한 등 설계 2·4절), 고정 커밋 조회(부재 vs 장애 구분), 검사 결과로부터 consensus 필드 생성, 발행 바이트 = 검사 바이트 확인. 합성 git 저장소로 시험.
2. 앱 `has/review-cards.js` 합의 유지 규칙(위 보정) + 시험.
3. 보고서 READY_FOR_REVIEW → 지피 검토.
4. 지피 APPROVE 후 순태씨 '올려' → main 반영, 그다음 07:45 예약 지시문에 발행 단계를 연결(그 전까지 07:45는 consensus를 쓰지 않음).

## 우선순위
현재 진행 중인 proactive-alert 단위 다음. 다른 승인 대기 작업보다 앞.

## 지금 그대로 둘 것
- 07:45 아침 절차는 consensus 필드를 쓰지 않는다(시험 `postmerge-crc` 발행 계약 유지).
- 과거 카드를 합의로 일괄 승격하지 않는다. 12-01 NVDA는 새 계약 시행 뒤 그날 지피 근거 JSON이 있을 때만 합의 표시.
