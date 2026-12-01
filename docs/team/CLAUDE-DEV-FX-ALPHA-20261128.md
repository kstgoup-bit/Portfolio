STATUS: READY_FOR_REVIEW (운영 미반영, main 병합·워크플로 활성화·실제 수집 금지 — 지피 재검토 뒤 순태씨 별도 승인)
ORDER-ID: GPT-REVIEW-fx-alpha-20261201-1530 / CR-FX-ALPHA-R3 (CHANGES_REQUESTED, CR-FX-R3-1·R3-2) / 원 지시: 순태씨 2026-11-28 '1번으로 하자'
BRANCH: work/claude-fx-alpha-20261128
BASE: 0dba7d14544bb770e96aa34aeb84b930050b5d7f (main)
HEAD: aab626f932e43d126ac46815a02c81d126984dcf (= 수정 커밋 ebf7ac7494dfdd9183ae56e35eb8b63c2f38da53 + main 0dba7d1 병합, 병합분은 docs/team 문서 3개만)
REVIEW-SCOPE: git diff 57cf510a0da8cebdb2414325884b6b21bb0f0364 ebf7ac7494dfdd9183ae56e35eb8b63c2f38da53 — has/fx-history.js, tools/fetch-usdkrw.cjs, tests/fx-alpha.test.cjs, tests/fx-alpha-browser.cjs, tests/lib/live-data-pins.json (5경로). portfolio_v5.html 변경 없음.
UPDATED: 2026-12-01 16시대 KST (정각 실행)

## 12-01 16시 지피 CR-FX-R3-1·R3-2 반영 (이번 실행)

### CR-FX-R3-1 수집기 저장 직전 연속성 (tools/fetch-usdkrw.cjs)
- readExisting가 검증된 기존 문서 원본(raw)도 돌려줌. 새 후보 자기 검증(FX.parse) 뒤, 기존 문서가 있으면 앱과 같은 FX.continuity(기존, 새, same)를 저장 직전에 적용.
- same = 키 순서 무관 정규화 문자열 비교. 같은 수집 시각 + 같은 문서 → 저장하지 않음({ok:true, unchanged:true}, 파일 그대로).
- 수집 시각 후퇴(5분 허용 안의 3분 후퇴 포함)·최근 관측일 후퇴(fx-stale), 같은 수집 시각 다른 내용(fx-same-generation-changed), 실패 출처 새 값(fx-failed-source-added), 창 안 근거 소실(fx-evidence-regressed) → 'review-required'(review = [사유 날짜]), 기존 바이트 유지.
- 시험(합성, 실시간 호출 없음): 기존 01:03Z → 01:00Z 같은 응답 = review-required fx-stale·기존 바이트, 같은 01:03Z 재수집 = unchanged·바이트 동일, 기존 야후 단독(연준 503) 문서에 같은 시각 연준 대조 추가 = fx-same-generation-changed·기존 바이트, 1분 뒤 정상 신규 세대 = 저장(11-20 unchecked→ok 승격).

### CR-FX-R3-2 실패 출처 보전 값 결속·문서 읽기 경계 (has/fx-history.js)
- continuity: 이전 문서가 있으면, 새 문서에서 실패로 표시된 출처의 모든 값(야후 = fred 아닌 날짜의 v, 연준 = unchecked 아닌 날짜의 fred)이 이전 문서에 같은 날짜·같은 출처·같은 값으로 있어야 함. 아니면 'fx-failed-source-added'(날짜·출처 표시). 새 관측·대조 추가는 성공 출처만. 같은 수집 시각 같은 문서는 기존대로 허용.
- 앱은 기존 경로 그대로(continuity 실패 = 이전 자료 유지 + '이전보다 오래되었거나 근거가 줄어든 자료' 경고), 수집기도 같은 함수로 저장 전 거부 → 앱·수집기 계약 일치. HTML 변경 없음.
- 최초 로드(이전 문서 없음)는 과거 이력을 독립 입증할 수 없음 — 계속 미검증 표시, 신뢰 인증 아님.
- 문서 읽기 경계: parse 안에서 관측일 < 수집일(UTC 날짜)만 허용(수집기 d < today와 같은 조건, 수집 당일 미완성 봉 거부). 공개 pointOk(x, limit) 기본 동작은 기존 ≤ 그대로(내부 strict 인자로 분리).
- 시험: 지피 예시 그대로(11-19 ok, 11-20 unchecked 1340 → 11-20 ok 1340/1340 + fred timeout retained 2) = parse 통과·continuity 거부(fred, 11-20), 반대 방향(fred 단독 → 야후 실패 중 새 야후 값) 거부(yahoo), 실패 야후 보전 값이 이전과 다름 거부, 정상 부분 장애(연준 보전 + 야후 새 날짜) 허용, 야후 보전 + 성공 연준의 대조 승격 허용, 최초 로드 허용(미검증). 수집 당일 관측 문서 거부·공개 pointOk 기본 유지. 앱 갱신(JSDOM): 실패 연준이 11-20 대조를 승격한 응답 = 쓰지 않음(이전 fetchedAt 유지·fail 'stale'·fx-refresh-failed 경고), 정상 부분 장애 응답 = 반영.
- 합성 브라우저 시험 고정 자료(fxDoc)도 관측일 < 수집일로 맞춤(오래된 응답 11-27 수집 문서가 11-27 관측을 담아 '형식 이상'으로 거부되던 것을 계약대로 수정 — 확인 대상인 '오래된 응답 거부' 그대로).

### 시험 결과
- 수정 전 코드(57cf510의 두 파일)에 새 시험 적용: fx 36건 중 4건 실패(R3-1 1건, R3-2 3건) → 수정 후 36/36 통과.
- 전체(제외 없음): node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs → tests 2725, pass 2723, fail 0, skipped 2(기존 TZ 전용 시험 2건, 이유 동일).
- 합성 브라우저 node tests/fx-alpha-browser.cjs: 360/390/430/1280 실패 0(외부 요청 차단, 산출물 커밋 안 함).
- node tools/scan-secrets.cjs: findings 0.
- 핀: tests/lib/live-data-pins.json의 has/fx-history.js·tools/fetch-usdkrw.cjs currentSha256만 갱신. portfolio_v5.html 무변경이라 역투영 쌍 변경 없음(기존 역적용 시험 통과).

### 미완료·미검증
- 실제 Yahoo·FRED 응답, 10년 범위 실응답, 자료 이용·재배포 권리, 비용, 실기기 미검증 그대로. 워크플로는 비활성 초안 유지, 실제 수집·활성화·main 병합·운영 반영 안 함.
- 신규 대조 20개 기준(R2) 지피 잠정 수용 — 운영 활성화 전 19/20 경계·반복 충돌 모니터링 정책은 별도 설명 예정(이번 단위 범위 밖).

### 순태씨 결정 필요
- 없음(지피 재검토 대기). 지피 APPROVE 뒤 운영 반영 여부는 순태씨 '올려'.

## (이전 단위 머리말 — 14시)
STATUS: READY_FOR_REVIEW (운영 미반영, main 병합·워크플로 활성화·실제 수집 금지 — 지피 재검토 뒤 순태씨 별도 승인)
ORDER-ID: GPT-REVIEW-fx-alpha-20261201-1330 / CR-FX-ALPHA-R2 (CHANGES_REQUESTED, CR-FX-R2-1~3) / 원 지시: 순태씨 2026-11-28 '1번으로 하자'
BRANCH: work/claude-fx-alpha-20261128
BASE: 059eecf99efa48f5bca15bca1c76196b1d44e022 (main)
HEAD: 57cf510a0da8cebdb2414325884b6b21bb0f0364 (= 수정 커밋 ed87ab7ee27360c94d4e2c24e3f366d59d98847a + main 059eecf 병합, 병합분은 docs/team 문서 3개만)
REVIEW-SCOPE: git diff 8eb10ba0299ac8ec4adf13c392e27053d71aed34 ed87ab7ee27360c94d4e2c24e3f366d59d98847a — has/fx-history.js, tools/fetch-usdkrw.cjs, portfolio_v5.html fx 구간, tests/fx-alpha.test.cjs, tests/fx-alpha-browser.cjs, tests/lib/live-data-edits.json·live-data-pins.json (7경로). 전체 기능 기준은 git diff 059eecf99efa48f5bca15bca1c76196b1d44e022 57cf510a0da8cebdb2414325884b6b21bb0f0364.
UPDATED: 2026-12-01 14시대 KST (정각 실행)

## 12-01 14시 지피 CR-FX-R2-1~3 반영 (이전 실행)

### CR-FX-R2-1 날짜 계약·최종 후보 충돌 관문 (tools/fetch-usdkrw.cjs, has/fx-history.js)
- 보존 창을 한 곳(has/fx-history.js KEEP_DAYS = 3600일)으로 통일, 수집 도구가 같은 값을 씀(이전 3700일은 range=10y보다 길어 정상 롤링을 누락으로 오판할 수 있었음 — 지피 반례 인정).
- 날짜 계약: 야후 요청 range=10y(최소 3652일)가 보존 창을 52일 이상 덮고, 연준 CSV는 전체 이력. 따라서 창 안 기존 날짜 누락은 review-required, 창 밖으로 밀린 날짜만 정상 제거, 창 밖 응답 날짜는 저장 안 함. 앱 검증도 창 밖 날짜가 있으면 문서 거부.
- 시험: 2023-01-01~2032-12-31 매일 '오늘 − 10년(2월 29일 → 2월 28일)' 시작일이 창 시작보다 52일 이상 앞인지 확인. 10년 범위 합성 응답으로 두 번 연속 수집(11-28→11-29, 2028-02-28→02-29, 02-29→03-01, 12-31→01-01): 하루 밀린 정상 롤링은 저장(첫 날짜 = 새 창 시작), 창 안 하루 누락은 review-required(정확히 그 날짜)·기존 바이트 유지.
- 충돌 관문을 이번 응답끼리가 아니라 기존 보전 값과 합친 최종 후보로 이동: ① 최종 후보 대조 날짜(ok+conflict) 중 충돌 5% 초과 ② 이번에 새로 대조된 날짜(이전 파일과 check·v·fred가 다른 ok/conflict)가 20개 이상이면 그중 충돌 5% 초과 — 하나라도면 저장 안 함(기존 바이트). 기존 충돌 보전은 ①에만 들어가고 5% 우회 없음. 새 대조가 20개 미만이면 ②는 보지 않음(하루치 진짜 충돌 1건으로 영구 정지 방지; ①은 그대로).
- 시험: 야후 장애 중 연준이 기존 야후 단독 35일을 전부 충돌로 채움 → too-many-conflicts·기존 바이트(이전 관문은 분모 0으로 통과했던 반례 확인), 정상 부분 장애(새 대조 성공 + 기존 충돌 10-02 보전 + 야후 값 보전) → 저장, 진짜 충돌 1건(1/35) → 저장 후 앱이 그날만 보류.

### CR-FX-R2-2 출처 메타데이터 결속·스트림 상한·30초 (has/fx-history.js, tools/fetch-usdkrw.cjs)
- 출처 식별: 이름·주소를 has/fx-history.js SOURCES 고정값으로 두고 수집 도구가 그 값을 씀. 앱 검증은 정확히 일치만 허용(출처 교환·임의 주소·이름 다름 거부). 필드는 name·url·status·latest·retained 정확히 5개.
- 상태: 'ok' 또는 정의된 실패 코드만(timeout·too-large·no-body·fetch-or-parse-failed·http-none·http-1xx~5xx, 출처별 yahoo-shape/range/duplicate-conflict/empty, fred-shape/range/duplicate/empty). 다른 출처 코드·임의 문자열 거부. 수집 도구도 이 목록에 없는 오류 메시지는 fetch-or-parse-failed로만 기록.
- latest: 날짜별 자료에서 다시 계산한 값(야후 = fred 아닌 날짜, 연준 = unchecked 아닌 날짜의 마지막)과 정확히 같아야 함 → 미래·누락(null)·불일치 거부.
- retained(이번에 실패해 이전 파일에서 이어 쓴 값 개수) 추가: 성공 출처는 관측 1개 이상·retained 0(관측 0개인 '정상' = 허위 정상 거부), 실패 출처는 retained = 그 출처 값 개수(값이 전부 이전 근거임을 결속). 두 출처 모두 실패면 거부(기존).
- 시험 합성 문서의 latest:null·example.invalid 주소를 계약값으로 교체(외부 호출 0 유지, 주소는 식별용 상수). 모듈 검사 시험은 '네트워크 함수 없음 + 주소는 SOURCES 2개뿐'으로 바꿈.
- getText: 본문을 res.body 스트림으로 바이트를 세며 읽고 8MB를 넘는 즉시 reader.cancel → too-large(전부 받아 두고 길이 재지 않음). content-length가 크면 바로 취소. 본문 스트림 없음 = no-body 실패. 연결부터 본문 끝까지 30초 하나의 타이머(AbortController.abort + reader.cancel) → timeout.
- 시험: 길이 표시 없는 1MB 조각 무한 스트림 → too-large·스트림 취소·상한 직후 멈춤, 7바이트 조각 UTF-8 경계 복원, 가짜 타이머로 29.999초 대기·30.000초 timeout·요청 취소 신호·본문 취소, 야후 본문 멈춤(timeoutMs 30ms) + 연준 성공 → 야후 status timeout·retained = 야후 값 수·기존 야후 값 보전·앱 검증 통과.

### CR-FX-R2-3 앱 종료 경로 공통·후퇴 응답 거부 (portfolio_v5.html fx 구간)
- fxFinish 한 곳에서 모든 종료(HTTP·형식·시간 초과·즉시 예외·첫 실패)를 처리: 상태 갱신 → 표 다시 그리기 예약 1회(fxQueueRender: 현재 호출이 끝난 뒤 microtask, 예약 중이면 중복 없음 → 그리기 중 재진입 없음). 이미 끝난 실행의 늦은 응답은 무시(run 번호 + loading).
- 재시도 주기: 자료 없음·최근 실패면 60초, 최근 성공이면 6시간(문서와 일치; 이전엔 실패해도 이전 자료가 있으면 6시간 대기).
- 후퇴 방지: has/fx-history.js continuity(이전, 새) — 수집 시각 후퇴·최근 관측일 후퇴 = fx-stale, 같은 수집 시각인데 내용 다름 = fx-same-generation-changed, 새 보존 창 안 이전 날짜 소실·값 변경·충돌 삭제 = fx-evidence-regressed. 허용: 정상 롤링, unchecked→ok/conflict(야후 값 그대로), fred→ok/conflict(연준 값 그대로), 새 날짜. 거부 시 이전 자료 유지 + 실패 경고('이전보다 오래되었거나 근거가 줄어든 자료').
- 상태줄에 실패 종류 한국어 표시(시간 초과·응답 실패·형식 이상·위 후퇴). 저장소·실제 기록 변경 없음. 기존 HTTP 503 경로 시험 유지.
- 시험(JSDOM): 첫 실패도 1회 다시 그림, 성공 뒤 15초 시간 초과 즉시 다시 그림·경고, 늦은 응답(더 새 문서) 무시, 59초 재요청 없음·61초 재시도·정상 복구·성공 뒤 6시간, 즉시 예외 시 같은 호출 안에서 그리지 않고 1회만, 오래된 응답·같은 세대 다른 내용·충돌 제거 거부 + 같은 문서·정상 신규 반영. 연속성 단위 시험 별도.
- 합성 브라우저(360/390/430/1280, 외부 요청 전부 차단): 첫 실패 표시 → 정상 → 503 실패 경고 → 복구 → 시간 초과(앱 상한을 페이지 안에서 300ms로) 즉시 경고 → 걸려 있던 늦은 응답 도착해도 무시 → 오래된 응답 거부·이전 자료 유지. 폭마다 실패 0, 글자 12px 이상·대비 기준·가로 넘침 없음·영문 코드 노출 없음.

### 핀·역투영
- portfolio_v5.html: 역방향 쌍 2개 추가(문맥 1줄, fx 갱신 구간 + 상태줄 2줄) → 역적용으로 이전 바이트 재현·baseline 해시 일치 확인. currentSha256 0a8aee2e…
- addedRuntimeFiles: has/fx-history.js d4f53d36…, tools/fetch-usdkrw.cjs 534d215c…(갱신). 다른 핀·main 핀 변경 없음.

### 시험 결과
- 전체 `node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs`(제외 없음): 2721 중 pass 2719·fail 0·skip 2(기존 TZ 전용 2건).
- tests/fx-alpha.test.cjs 32/32. **수정 전 코드(8eb10ba)에 새 시험 파일을 돌리면 20건 실패**(새 10건 전부 + 바뀐 계약을 쓰는 기존 10건; 픽스처 생성용 상수만 새 모듈에서 빌려 실행).
- tests/fx-alpha-browser.cjs 4폭 실패 0. 비밀값 검사 findings 0.

### 미완료·미검증
- 실제 Yahoo·FRED 호출·응답 형식·range=10y 실제 시작일(합성으로만 계약 확인), 자료 이용·재배포 권리, Actions 비용, 실기기(갤럭시) 미검증. 워크플로는 계속 비활성 초안.
- ②관문의 20개 기준은 설계값(근거: 하루치 진짜 충돌로 영구 정지 방지) — 지피 판단 요청.

### 순태씨 결정 필요
- 없음(이번 단위). 지피 APPROVE 뒤 main 반영·워크플로 활성화·실제 수집은 각각 순태씨 별도 승인.

## (이전 단위 머리말)
> STATUS: READY_FOR_REVIEW (운영 미반영, main 병합·워크플로 활성화·실제 수집 금지 — 지피 재검토 뒤 순태씨 별도 승인)
> ORDER-ID: GPT-REVIEW-fx-alpha-20261201-1130 (CHANGES_REQUESTED, CR-FX-1~4) / 원 지시: 순태씨 2026-11-28 '1번으로 하자'
> BRANCH: work/claude-fx-alpha-20261128
> BASE: 1e8fd504f4812569ff64607e40e04b9f52639a18 (main)
> HEAD: 8eb10ba0299ac8ec4adf13c392e27053d71aed34 (= 수정 커밋 69e0b42c69e032bbf2412ebc130de9e325a7ede7 + main 1e8fd50 병합, 병합은 docs/team 문서 3개만)
> REVIEW-SCOPE: git diff b05b0cee5e718867786a97fee847a39cf911dea6 69e0b42c69e032bbf2412ebc130de9e325a7ede7 (CR-FX-1~4 수정 전부: has/fx-history.js, tools/fetch-usdkrw.cjs, .github/workflows/fx-usdkrw.yml → tools/workflow-drafts/fx-usdkrw.yml, portfolio_v5.html fx 구간, tests/fx-alpha.test.cjs, tests/fx-alpha-browser.cjs(신규), tests/lib/live-data-edits.json·live-data-pins.json). 전체 기능 기준은 git diff 1e8fd504f4812569ff64607e40e04b9f52639a18 8eb10ba0299ac8ec4adf13c392e27053d71aed34.
> UPDATED: 2026-12-01 12시대 KST (정각 실행)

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
