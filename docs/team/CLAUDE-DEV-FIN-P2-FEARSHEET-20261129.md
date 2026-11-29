STATUS: READY_FOR_REVIEW
ORDER-ID: GPT-REVIEW-fin-p2-fearsheet-20261129-1530 CR-FIN-P2-R8 (원 CR: GPT-REVIEW-fin-postmerge-20261128-1730 CR-FIN-P2)
BRANCH: work/claude-fin-p2-fearsheet-20261129
BASE: 08df923b40213b8edbab73d5dab4922ce8a58a2d (지피 1530 검토 HEAD)
HEAD: e56022dec4131a11176a39e69a244d7ed332c675
REVIEW-SCOPE: git diff 08df923 e56022d -- gas/has-fear-sheet.gs tests/fear-sheet-gas.test.cjs (사이의 d7b20ff는 main 문서 병합뿐 — 두 파일 변화 없음). 보고서 문서 정합(수동 복구 금지 명시). 화면 변경 없음, 실제 시트·트리거·GAS 배포 없음, 새 저널·메타데이터·스키마·열 없음.
UPDATED: 2026-11-29 16시대 KST

# CR-FIN-P2-R8 반영 (11-29 16시 정각)

## 지적 → 변경
| 지적 | 변경 |
|---|---|
| R8 history는 머리글만 수식 검사, 마지막 값 행 아래를 사전 확인 없이 서식 변경·setValues → 값 없는 A4/F4 메모가 다음 세대 자료에 결합, 빈 셀 병합이면 서식 변경 후 쓰기 실패 가능 | 새 `hasFearSheetCheckAppendTarget_`: **history 추가가 실제로 필요할 때만**(같은 세대 완료·후보 없음이면 호출 안 함), 첫 `setNumberFormat`·쓰기 전에 정확한 대상 `getRange(last+1, 1, rows.length, 12)`의 값·수식(표시값 빈 수식 포함)·셀 메모·겹치는 병합(`getMergedRanges` — 대상에 일부만 걸쳐도 반환)을 읽어 검사. 있으면 `fear-sheet-history-target-not-empty:<value/formula/note/merge>:row<n>`, 읽기 예외면 `fear-sheet-history-target-unreadable:row<n>` — 값·서식·트리거·속성·latest 변경 없음, flush·성공 로그 없음. 대상 밖 메모·병합·서식은 읽지도 바꾸지도 않음, 과거 행 재검사 없음 |
| 문서 정합: 소스 21~23행 R4/R5 '같은 원본 재실행만 latest 복구' 주석이 R6과 상충 | 해당 주석을 `[R4 당시: … — R6에서 폐기, 지금은 자동 복구 없이 중단]`으로 표시, R8 항목 주석 추가 |
| 문서 정합: 수동 복구 예시 | 아래 '수동 복구' 항목을 **실제 승인 전 수행 금지**로 고침. 부분 기록을 지우거나 latest로 복사해 확정하는 것 자체는 원본 완전성 증명이 아님 → 원본 독립 확인·별도 백업·순태씨 승인 없이는 복구하지 않고 중단 유지 |

## 시험
- tests/fear-sheet-gas.test.cjs 51/51 (이전 48, 신규 3). 신규: (1) g1 뒤 history A4 메모 / F5 메모 / 3행에서 시작해 4행에 걸친 병합 / L5 단일 병합 / A4 표시값 빈 수식 / 대상 메모 읽기 예외 / 대상 병합 읽기 예외 — 7사례 모두 g2 중단, 값·서식·트리거·속성 변경 0, flush 0, latest g1 유지, 대상 서식 그대로. (2) 회귀: 대상 밖(6행 메모·8행 병합·과거 2행 메모) 그대로 두고 g2 정상 추가, 같은 세대 재실행 unchanged(추가 없어 검사 안 함), 후보 없음 세대 정상, 이후 대상에 걸린 메모는 g4에서 중단. (3) 소스 순서: 대상 검사 → 서식 → 쓰기.
- 가짜 객체 보강: `getMergedRanges`를 실제 의미(범위와 겹치는 병합 반환)로 교차 모델링(병합 {r,c,nr,nc}, 기존 1칸 병합 시험 그대로 통과), 시트별 `readFail` 읽기 실패 주입.
- 수정 전 코드(08df923 소스)에 새 시험 파일 적용 시 3건 실패 확인(반례 재현).
- 전체 `node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs`(jsdom NODE_PATH): 2548 중 pass 2544 · fail 2 · skip 2. 실패 2건은 이전 실행·main과 같은 보호 목록 2건(683 portable proof, 1217 daily repair 원본 보존 — 이번 변경과 무관, 최종 통합 전 해결 필수). `node tools/scan-secrets.cjs` findings 0.
- 새 gas/has-fear-sheet.gs sha256 6a5ba9f1e804129598caa1a145a31ecf79c25e01676c7ab07ba6ce378f7cc40f (핀 갱신은 최종 통합에서만).

## 미완료·미검증
- 실제 Apps Script `getMergedRanges`·`getNotes`의 동작·원자성, 사람 동시 편집은 미검증(합성 시험만). 검사 후 쓰기 전 사이 사람 편집은 잠금 범위 밖.
- 후보 없음 세대의 독립 durable 근거 부재, 실제 setValues 원자성 한계는 운영 승인 전 해결 또는 순태씨의 명시적 수용 필요(이번 범위에서 저널 구현 안 함).

## 순태씨 결정 필요
- 없음(이번 단위). 운영 반영·실제 시트 설정은 P2 최종 APPROVE 뒤 별도 승인.

# CR-FIN-P2-R6~R7 반영 (11-29 14시 정각)

## 지적 → 변경 (gas/has-fear-sheet.gs, 기존 시트 형식만 사용)
| 지적 | 변경 |
|---|---|
| R6 미확정 history(history만 앞선 세대)를 행 구조·내용 일치만으로 확정 처리 → 2행 중 1행 기록 후 1행짜리 같은 세대 원본이 오면 성공 | **자동 복구 제거.** 미확정 세대가 같은 세대·같은 시각이고 내용까지 같아도 `fear-sheet-recovery-required:<세대>`로 값·서식·트리거·속성 변경 없이 중단(성공 보고·flush 없음). 내용이 다르면 기존처럼 `history-incomplete`, 다른 세대는 `pending-generation`, 다른 시각은 충돌. 근거: 기존 형식(및 PUBLIC 포인터 해시·UUID)에는 당초 시도 원본의 행 수·내용과 독립 결속되는 기록이 없고 PUBLIC 이전 자료는 새 포인터 저장 뒤 지워지며, rank는 실행 시각(now) 기준이라 재실행 원본이 당초와 같다고 입증할 수 없음 |
| R6 확정된 같은 세대 unchanged와 구별 | latest·history 둘 다 같은 세대로 확정(latest가 같은 세대 history 전체와 A열까지 일치)된 경우의 재실행만 `unchanged`/history 추가 없음. 정상 첫 기록·이후 세대·후보 없음 세대는 그대로 진행(회귀 시험) |
| R7 A열 형태만 확인, 키에서 제외 → latest A2를 다른 유효 시각으로 바꿔도 g2가 덮어씀 | 관리 행 구조에 **묶음 안 A열 모두 같음** 추가, latest 관리 행은 같은 세대 history의 A열과 행마다 **정확히 같아야** 인정(아니면 `latest-not-backed`). 재시도 입력의 새 기록시각은 내용 대조(A열 제외 키)와 분리 — 같은 세대 재실행이 새 기록시각을 만들어도 unchanged |
| R7 C열 String 변환(123 = '123') | latest 구조 검사·history 묶음 모두 C열 **문자열만**(숫자·빈칸이면 latest `latest-unrecognized`, history `history-unrecognized:row<n>`). 세대 비교는 String 변환 없이 그대로 |
| R7 날짜 정규화 범위 | B열: ISO Z 문자열 또는 Date → 실제 순간(ISO). J열: 'yyyy-MM-dd' 문자열 또는 Date → 시트 시간대 yyyy-MM-dd. 그 밖의 열은 정규화 없음(E·G·H 숫자 타입, 나머지 문자열 고정) |
| R7 setup 사전검사가 값 있는 탭만 확인(빈 latest에 메모·병합만 → 머리글 쓰고 나서 실패) | 값이 없는 기존 탭도 **첫 변경 전에** 관리 영역(latest A1:L21, history A1:L1)의 수식·메모·병합 검사 → 있으면 아무것도 바꾸지 않고 중단(트리거 생성도 없음) |

## 운영 이행·수동 복구 절차(문서 제안, 실제 시트 변경은 승인 후)
- `recovery-required`가 나면 자동 처리 없음, **중단 유지가 기본**. [R8 정정] 이전 판의 '(1) 그 세대 행을 지우거나 옮긴 뒤 재실행 / (2) latest로 복사해 확정' 예시는 **실제 승인 전 수행 금지**. 부분 기록을 지우거나 복사해 확정하는 것 자체는 원본 완전성 증명이 아니므로, 원본(당초 공개 요약)의 독립 확인·시트 별도 백업·순태씨 승인 세 가지가 모두 갖춰지기 전에는 복구하지 않는다. 처리 전까지 매일 실행은 같은 오류로 계속 중단(트리거 실패 알림으로 보임).
- 후보 없음 세대는 history에 행이 없어 latest가 유일 기록 — latest 쓰기가 실패하면 시트에 남는 부분 상태가 없으므로 재실행은 '복구'가 아니라 새 기록(가짜 원자 모델 기준). 실제 setValues 부분 기록은 구조 검사(`latest-unrecognized`)로 중단.
- 기존 실제 시트 영향: 이전 버전 기록 중 latest·history A열이 다르거나, C열이 숫자로 바뀐 세대, history만 남은 세대가 있으면 첫 쓰기부터 중단 → 시트 확인 후 정리 승인 필요. 기존 데이터의 서식 변경이 필요한 setup(latest 글자 서식)도 승인 전 실제 실행하지 않음.
- 자동 복구를 되살리려면 당초 세대 전체의 정규화 내용·행 수·시각을 지속 보존하는 저널(예: 별도 보호 탭 또는 스크립트 속성에 세대별 행 수·내용 해시, 후보 0개 세대 포함)이 필요 — **설계 제안만**, 시트·속성·열 추가는 승인 전 하지 않음.

## 시험 (tests/fear-sheet-gas.test.cjs 48건, 이전 41)
- 신규 7: R6 KR+US 2행→KR 1행 부분 기록→같은 세대·시각 KR 1행 축소 원본 `recovery-required`·당초 원본 `history-incomplete`, 변경·flush 0 / 후보 없음 세대 latest 실패 뒤 재실행은 새 기록·이후 unchanged / 정상 첫 기록·다음 세대·확정 같은 세대 unchanged 회귀 / R7 latest A2·A3를 다른 유효 시각으로 변경·latest 안 A열 불일치 → g2 중단 / 같은 세대 재실행이 새 기록시각을 만들어도 unchanged / C열 숫자 123(latest·history) 중단 / setup 빈 latest·history에 메모·병합·수식만 있으면 변경 0·트리거 0 중단, 빈 탭 정상 설정 회귀.
- 기존 4건 조정(자동 복구 기대 → `recovery-required` 중단 + 변경 0 확인): 응답 유실 history, 고정 영역 A1:L21(수동 복구 모사 후 1회 쓰기 범위 확인), R4 g3 같은 원본, history-only 최초 기록.
- 수정 전 코드(b9ca5ee)에 새 시험 파일 적용 시 8건 실패 확인(반례 재현).
- 전체 `node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs`(jsdom NODE_PATH): 2545 중 pass 2541 · fail 2 · skip 2. 실패 2건(portable proof…, independent: original source…)은 이전 보고와 같은 보호 목록 문제(main 동일, 최종 통합 전 해결 필수).
- `node tools/scan-secrets.cjs` findings 0.

## 보호 핀
- fin-wire 최종 통합에서만 gas/has-fear-sheet.gs 새 해시 80267e51e6b397177f9a396832aa16133333e2aa9e6ace915dac9972d4f1836a 로 갱신(이전 e658a00c… 대체).

## 미완료·미검증·한계
- 실제 Apps Script 미실행(가짜 객체만): getNotes·getMergedRanges·getFormulas 실제 반환(빈 탭 포함), setValues 원자성, flush 확정, LockService 대기 미확인.
- 실제 배포 시트가 새 규칙을 통과하는지 미확인(위 이행 영향).

## 순태씨 결정 필요(나중에)
- 이 수정본 실제 GAS 반영·설정 재실행, 기존 실제 시트 정리, 저널(세대별 행 수·해시) 추가 여부 — 모두 별도 승인.

---


# CR-FIN-P2-R4~R5 반영 (11-29 12시 정각)

## 지적 → 변경 (gas/has-fear-sheet.gs, 기존 시트 형식만 사용)
| 지적 | 변경 |
|---|---|
| R4 이전 세대 판단이 latest 시각만 사용 → history만 앞선 g3 무시하고 g2 기록 | history를 세대별로 묶어(세대·시각·행·수식 여부) 가장 늦은 묶음을 찾음. 그 묶음이 latest 세대가 아니고 latest보다 늦으면(또는 latest가 비어 있으면) **미확정 세대**: 같은 세대·같은 시각 원본만 묶음 전체 대조 후 latest 복구(history 추가 없음), 다른 세대는 과거(g2)·미래(g4) 모두 `fear-sheet-pending-generation:<세대>`로 변경 없이 중단. 미확정 묶음이 불완전하면 `history-incomplete`. 같은 세대 다른 시각·최상단 같은 시각 다른 세대는 충돌 |
| R4 단순 행 수로 완전성 추정 금지 | 완료 판정은 묶음 전체 키(시장·순위·티커·하락률·가격·통화·기준일·출처·판단, 순서 포함)가 이번 원본과 같을 때만 |
| R4 세대·시각 읽을 수 없는 history | 세대 빈칸·시각(ISO Z 문자열 또는 Date) 해석 불가 행이 있으면 순서 판단 불가 → `history-unrecognized:row<n>` 중단. 과거 행은 고치지 않음(앞 0 유실 행 포함) |
| R5 기존 latest가 관리 데이터인지 미입증(L 메모·H 수정 덮어씀, 근거 없는 14행 인정) | latest는 2행부터 빈 행 없이 이어진 **관리 행 구조**(A 'yyyy-MM-dd HH:mm' 문자열, 같은 세대·시각, 국내 뒤 미국, 시장별 순위 정수 1..n·최대 10, 티커 형식 문자열, 하락률 숫자, 가격 양수, 통화 KR=KRW/US=USD, 기준일 문자열/Date, 출처 허용 목록, '판단 보류') 또는 '후보 없음' 단독 행이어야 함 → 아니면 `latest-unrecognized`. 관리 행이면 **같은 세대 history 묶음 전체와 정확히 같아야** 함 → 다르거나 history 없음(legacy) → `latest-not-backed:<세대>` 중단(자동 이행·덮어쓰기 없음, 별도 승인 대상). '후보 없음'인데 같은 세대 history 있음 → 같은 오류 |
| R5 history 본문 수식 미검사 | history 본문 getFormulas를 읽어, 복구·대조 근거로 쓰는 묶음(latest 세대·미확정 세대·이번 세대)에 수식이 있으면 `formula-in-history:<세대>` 변경 없이 중단. 무관한 과거 행 수식은 순서 판단에만 쓰고 손대지 않음 |
| R5 보호 범위 명시 | latest A1:L21에 셀 메모(`note-in-managed-area`)·병합(`merge-in-managed-area`)이 있으면 설정·쓰기 모두 중단. 글꼴·색 등 그 밖의 사용자 서식은 검사하지 않음(setValues가 바꾸지 않음). 사람 동시 편집은 스크립트 잠금 밖(머리 주석 명시) |
| R5 키 타입 정규화 | 구조 검사로 타입을 먼저 고정(순위·하락률·가격 숫자, 티커 문자열, B/J만 Date 허용)한 뒤 키 비교 → '1' 문자열 순위·숫자 티커는 일치로 보지 않음 |

## 시험 (tests/fear-sheet-gas.test.cjs 41건, 이전 29)
- 신규 12: g1→g3(history 성공/latest 실패)→g2 중단·g4 중단·g3 같은 원본만 복구 후 unchanged / g1→g3(history 1행만)→g4 중단·g3 재실행 incomplete / 첫 실행 history만 기록 뒤 같은 세대 다른 시각 충돌·과거 세대 중단·같은 원본 복구 / latest flush 실패(지연) → 미확인 오류·잠금 해제 → 재실행 unchanged / latest 부분 기록(새 KR+옛 US 섞임) 중단 / 빈 latest·빈 history 첫 기록, 후보 없음 latest가 history보다 새 것 정상 / L열 메모·H열 수정·티커 공백 후 g2 중단·보존 / 순위 틀림·시장 11개·미국 먼저·빈 행 뒤 값·숫자 티커·문자열 순위 중단 / 근거 없는 legacy 10행·14행 거부 / 기대 표시값 수식으로 복구·대조 시도 거부 / 후보 없음+같은 세대 history·메모·병합·읽을 수 없는 history 시각·A열 수정 중단 / Date 정규화·후보 없음·정상 관리 행 회귀.
- 모든 중단 사례는 값·서식·트리거·속성 변경 0과 성공 보고 없음(예외)을 함께 검사. 기존 시험 3건 조정: history 보존 시험은 latest가 근거로 뒷받침되는 상태에서 legacy 행 보존 확인(latest 빈 상태+legacy만 있으면 중단 확인 추가), 같은 세대 latest 수정은 `latest-not-backed`, 고정 영역 시험은 근거 없는 14행 대신 실제 기록된 13행 g0 사용.
- 수정 전 코드(26cacf1)에 새 시험 파일 적용 시 10건 실패 확인(반례 재현).
- 전체 `node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs`(jsdom NODE_PATH): 2538 중 pass 2534 · fail 2 · skip 2. 실패 2건(portable proof…, independent: original source…)은 이전 보고와 같은 보호 목록 문제(main 동일 재현, 최종 통합 전 해결 필수).
- `node tools/scan-secrets.cjs` findings 0.

## 보호 핀
- fin-wire 최종 통합에서만 gas/has-fear-sheet.gs 새 해시 e658a00c7c4501a9a87ba16e5ce80c2f08ff27ab0cc0502315b644a618c237ac 로 갱신(이전 25e79d59… 대체).

## 미완료·미검증·한계
- 기존 형식만으로는 구분 못 하는 경우: 같은 세대·같은 시각 원본이 history에 남은 일부 행과 똑같이 짧으면(예: 2행 원본 중 1행만 써진 뒤 1행짜리 같은 세대 원본이 옴) 완료로 볼 수 있음. 실제 파이프라인은 같은 세대=같은 요약이라 가능성은 낮지만 입증은 못 함. 막으려면 세대별 행 수 표시(새 열·메타데이터)가 필요 — 스키마 변경이라 승인 전 하지 않음.
- 실제 배포 시트가 이 규칙을 통과하는지 미확인: 기존 latest가 history와 다르거나(이전 버전 기록·사람 편집), history에 세대·시각을 읽을 수 없는 행이 있거나, latest가 비어 있고 history만 있으면 첫 쓰기부터 중단됨 → 사람이 시트를 보고 정리할지 별도 승인 필요(자동 이행 없음).
- 실제 Apps Script 미실행(가짜 객체만): getNotes·getMergedRanges·getFormulas 실제 반환, setValues 원자성, flush 확정, LockService 대기 미확인.

## 순태씨 결정 필요(나중에)
- 이 수정본 실제 GAS 반영·설정 재실행(별도 승인), 기존 실제 시트 정리 여부, 세대별 행 수 표시 같은 스키마 추가 여부.

---


# CR-FIN-P2-R1~R3 반영 (11-29 10시 정각)

## 지적 → 변경 (gas/has-fear-sheet.gs)
| 지적 | 변경 |
|---|---|
| R1 history 중복이어도 latest 항상 교체 → 과거 세대로 역행 | latest 현재 세대·generatedAt을 읽어 **실제 순간** 비교: 새 것이 더 이전이면 `held/older-generation`(아무것도 안 씀), 같은 시각 다른 세대·같은 세대 다른 시각 → `fear-sheet-conflict:*` 중단, 같은 세대 같은 내용 → latest 그대로(`unchanged`), 같은 세대 다른 내용 → 충돌 중단. 세대 ID 사전순 비교 없음(시험: 'zzz-older'도 보류). 섞인 세대·시각 없음 → `latest-unrecognized` 중단 |
| R1 Date 셀 처리 | 비교 키 정규화: B열 Date/문자열 → 실제 순간 ISO, J열 Date → 시트 시간대 yyyy-MM-dd. A열(기록시각) 비교 제외 |
| R1 history 한 행만 일치해도 완료 | 같은 세대 행 전체(행 수·시장·순위·티커·하락률·가격·통화·기준일·출처·판단, 순서 포함)가 기대값과 같을 때만 완료. 다르면 `history-incomplete:<세대>` 변경 없이 중단(복구 필요). history에 같은 시각 다른 세대 → 충돌 |
| R1 응답 유실·부분 쓰기 | 시험: 쓰기 성공 후 예외 → 재실행 시 history 중복 없음·latest 1회 완성 / latest 성공 후 예외 → 재실행 unchanged / 1행만 쓰고 실패 → 재실행 incomplete 중단. 문서에서 "실패 시 직전본 보존 보장" 표현 삭제(실제 원자성 미확인 명시) |
| R2 setup 잠금 없음·트리거 삭제 후 생성 | setup도 같은 script lock(busy면 변경 없음). 변경 전 사전검사(트리거·기존 탭 머리글·관리 영역). 정상 트리거 1개면 유지(삭제·재생성 없음), 없을 때만 생성, 2개 이상·CLOCK 아님 → 변경 없이 중단. 생성 실패 시 삭제된 것 없음 → 재실행으로 1개. ID 저장 실패 시 생성된 시트 주소를 오류로 보고. 소스에 deleteTrigger 없음 |
| R2 flush 없이 해제 | history setValues → `SpreadsheetApp.flush()` → latest setValues → flush → 해제(finally, 해제 예외도 처리). flush 실패 → `fear-sheet-flush-failed:<탭> (기록 확정 여부 미확인)`, history flush 실패 시 latest 시작 안 함. 설정 끝에도 flush. 스크립트 잠금은 사람의 직접 편집을 막지 못함을 머리 주석에 명시 |
| R2 latest setNumberFormat이 기존 서식 변경 | 쓰기 경로에서 latest 서식 변경 제거. latest A2:L21 글자 열(A~D,F,I~L) 서식은 **설정에서만** 맞추고, 쓰기는 서식이 '@'가 아니면 `latest-format-not-managed`로 중단. history는 마지막 행 아래 새 칸의 서식만(기존 행 값·서식 불변 시험). 숫자 열 E·G·H는 숫자 유지 |
| R3 A:L 내부 메모·수식 미보호 | latest 고정 관리 영역 A1:L21만 한 번의 setValues로 교체(이전: 마지막 행까지 가변). 21행 밖 자료(A30 메모) → `outside-managed-area`, 영역 안 수식(G5) 또는 머리글 수식(같은 표시값) → `formula-in-managed-area`, 모두 변경 없이 중단. history는 머리글 수식 검사 |
| R3 수식 해석 문자열 | 쓰기 전 계약: 세대 `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$`, generatedAt ISO Z, 통화 KR=KRW·US=USD, 출처 허용 목록(yahoo-chart-v8-via-gas), 기준일 yyyy-MM-dd, 판단 '판단 보류', 티커 KR 6자리·US 형식, 하락률·가격 유한 숫자. 모든 텍스트 `=,+,-,@` 시작 거부 → `fear-sheet-unsafe-value:<항목>` 쓰기 전 중단 |

## 시험
- tests/fear-sheet-gas.test.cjs 29건(이전 13): 설정 잠금·재실행 무변경·동시 실행(첫 실행 중 setup/write busy)·중복/이상 트리거·트리거 생성 실패·ID 저장 실패·기존 시트 사전검사 / 열기 실패 / 미설정 / 머리글·열·머리글 수식 / A30 메모·G5 수식·서식 미관리 / 쓰기 순서 history→flush→latest→flush→해제 / flush 실패 / history 보존·새 칸만 서식·latest 서식 무변경 / KR만 있는 불완전 세대 / 부분 쓰기 재시도 / 응답 유실 재실행 / g1→g2→g1 보류 / 같은 시각 다른 세대·같은 세대 다른 시각 / Date 셀 정규화 unchanged / 같은 세대 다른 내용 / 섞인 latest / 고정 영역 A1:L21·실패 주입 / 후보 없음 재실행 / 미공개·잘못된 요약 / 위험 문자열 8종 / **실제 has/universe-screen.js validateSummary·rank 결합 합성 요약**(401종목, 006800 앞 0 문자열 유지) / 실제 validator가 통과시키는 '=1+1' 세대·IMPORTXML 출처·'@x' 통화를 시트 작성기가 쓰기 전 보류 / 앞 0 보고 읽기 전용 / 원문 정적 검사.
- 전체 `node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs`(jsdom NODE_PATH): 2526 중 pass 2522 · fail 2 · skip 2. 실패 2건(portable proof…, independent: original source…)은 origin/main 작업 트리에서 같은 파일 단독 실행으로 동일 실패 재현(보호 목록 문제, fin-wire 최종 통합 큐).
- `node tools/scan-secrets.cjs` findings 0.

## 보호 핀
- main 핀 없음. fin-wire 브랜치 live-data-pins.json의 gas/has-fear-sheet.gs는 승인 후 최종 통합에서만 새 해시 25e79d5923f4bdd939e881d590870faae4f6668deaa3305b831df3935b346fe3 로 갱신(이전 보고의 b3b7920e… 대체).

## 미완료·미검증
- 실제 Apps Script 미실행(가짜 객체만). 실제 setValues 원자성·flush 후 저장 확정·getNumberFormats 기본값 문자열·getFormulas·LockService 대기, 실제 Sheets가 '2026-11-27'·ISO 문자열을 Date로 바꾸는지 여부 미확인(코드는 양쪽 모두 처리).
- 기존 배포 시트는 latest A2:L21 글자 서식이 안 맞을 수 있어, 반영 시 설정(hasFearSheetSetup) 1회 재실행 필요(사람 실행·별도 승인). 기존 latest가 21행을 넘거나 수식이 있으면 설정·쓰기 모두 중단 → 사람이 확인.
- 이전 세대 재전달 시 history에도 기록하지 않음(보수적 보류). 기존 history 복구·수동 편집 없음.

## 순태씨 결정 필요(나중에)
- 이 수정본을 실제 GAS에 반영할지·설정 재실행(별도 승인). 과거 history 앞 0 빠진 국내 티커 처리 여부.

---
# (이전) CR-FIN-P2 08시 보고
# CR-FIN-P2 — 공개 곡소리 시트 원본 보호 (저장소 코드 + 합성 시험만)

## 처리한 지피 문서
- GPT-REVIEW-fin-p1-gate-20261129-0730: VERDICT APPROVE (STATIC_ONLY / SYNTHETIC_CONTRACT_ONLY). 범위는 미연결 순수 함수·합성 계약 시험 정적 검토. main 병합·운영 반영 승인 아님 → 순태씨 승인 요청 없음. 지피가 남긴 생산 연결 전 조건(__createTrustForContractTest 생산 번들 제거, 실제 원문 검증·해시 결속, freezeCopy 엄격 스키마, FIN_MAX_AGE_DAYS 550일 UTC 날짜 vs F.assess 밀리초 경계 통일)은 fin-wire 최종 통합 전 필수 조건으로 보존.

## 지적 → 변경 (gas/has-fear-sheet.gs)
| 지적(1730 §3) | 변경 |
|---|---|
| 기존 ID 열기 실패 시 새 시트 자동 생성·ID 덮어씀 | `hasFearSheetOpen_` 실패 → `fear-sheet-open-failed`로 중단. 새 시트 생성은 설정에서 ID가 없을 때만 |
| 설정과 쓰기 미분리 | 쓰기는 시트·탭·트리거·속성을 만들거나 바꾸지 않음(없으면 `fear-sheet-not-setup`). 설정은 끝에 쓰기를 자동 실행하지 않음 |
| Sheet1/시트1 내용 검사 없이 삭제 | 삭제 코드 제거(기본 탭 유지) |
| F열 기존 이력 값 일괄 재기록 | 자동 재기록 제거. 새 행의 티커 칸만 글자 형식. 과거 앞 0 빠진 행은 `hasFearSheetPadKrReport`(읽기 전용 개수)로만 확인 — 고칠지는 사람이 결정 |
| latest.clearContents 후 실패 시 이전 결과 소실 | clearContents 없음. 머리글+본문+빈칸 채움을 한 번의 setValues로 교체 → 실패 시 직전본 그대로 |
| 잠금 해제 후 쓰기(동시 실행 중복·덮어쓰기) | 잠금을 PUBLIC 읽기부터 마지막 쓰기까지 유지 |
| 마지막 한 행 세대만 비교 | history 전체 C열에서 같은 세대 존재 시 추가 안 함(과거 세대 재실행 포함) |
| (추가) 사용자 자료 덮어쓰기 방지 | 1행 머리글 불일치·12열 초과 자료가 있으면 쓰지 않고 중단 |
| (추가) 순서 | history 먼저, latest 나중 — history 실패 시 latest 보존, 재실행 시 세대 멱등 |
- 후보 없음 행을 12열 전체로 맞춤(이전 6열 appendRow).
- 계산·곡소리 판단·core 필터·열 구성은 그대로.

## 시험
- 새 tests/fear-sheet-gas.test.cjs 13건(가짜 Spreadsheet/Lock/ScriptApp, vm): 설정 1회 생성·기본 탭 유지·쓰기 미실행·트리거 1개 / ID 열기 실패 시 설정·쓰기 모두 변경 0·ID 유지 / 미설정·탭 없음 중단 / 머리글·열 초과 중단 / 잠금 아래 읽기·마지막 쓰기 후 해제·busy 시 아무것도 안 함 / 과거 history 바이트 보존·extra 미기록·새 칸만 형식 / 과거 세대 재실행 멱등 / latest 실패 시 직전본 보존·한 번에 교체·축소 / history 실패 시 latest 보존 / 후보 없음 / 미공개·잘못된 요약 시 변경 0 / 앞 0 보고 읽기 전용 / 원문에 파괴적 호출 없음.
- 전체: `node --require ./tests/lib/no-network.cjs --test tests/*.test.cjs` (jsdom NODE_PATH) 2510 중 pass 2506 · fail 2 · skip 2. 실패 2건(daily-repair-protection "portable proof…", kis-auth-independent "independent: original source…")은 BASE main 5af5e22 작업 트리에서 같은 파일 단독 실행으로 동일 실패 재현 — 이번 변경과 무관, 기존 보호 목록 문제(fin-wire 최종 통합 큐).
- `node tools/scan-secrets.cjs` findings 0.

## 보호 핀
- main에는 이 파일 핀 없음. fin-wire 브랜치(work/claude-fin-wire-20261126) tests/lib/live-data-pins.json에 `gas/has-fear-sheet.gs` 이전 해시 f040f911…a7d3 등록됨. 이번 승인 시 새 해시 b3b7920ec4b9c67738c64a6cd21af1a8f0f5bfca27cafbb223799d074cb706a7 로 fin-wire 최종 통합에서만 갱신(기준 완화 아님).

## 미완료·미검증
- 실제 Apps Script 환경 미실행(가짜 객체 합성 시험만). 실제 `getLastColumn`·`setValues` 원자성·LockService 대기 동작, 기존 시트의 공유 상태·배포본·쓰기 권한은 미검증.
- 잠금을 쓰기 끝까지 쥐므로 곡소리 계산 단계(hasScreenStep_)가 같은 스크립트 잠금을 기다릴 수 있음(수 초 예상, 미측정).
- 실제 배포된 GAS·시트·트리거는 바꾸지 않음.

## 순태씨 결정 필요(나중에)
- 이 수정본을 실제 GAS에 반영할지(별도 승인). 과거 history의 앞 0 빠진 국내 티커를 고칠지 여부(현재는 개수 확인만).
