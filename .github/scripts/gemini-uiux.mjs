// 재미(Gemini) UI/UX 자동 회신 — 클로가 올린 질문지(UIUX-ASK-*.md)를 읽고 GEMINI-UIUX-*.md 를 만든다.
// 설계 원칙(협업 규칙 §4):
// - 재미에게 보내는 것은 질문지 본문과, 질문지에 적힌 합성 캡처(png/jpg/webp)뿐이다. 앱 소스·실제 자료·다른 비밀값은 보내지 않는다.
// - 재미에게 도구(셸·파일 쓰기)를 주지 않는다. 이 스크립트가 직접 Gemini API 한 번 호출 → 답을 파일로 쓴다.
// - 이미 회신 파일이 있으면 다시 묻지 않는다(중복 비용 방지).
// - 의존성 없음(Node 20+ 내장 fetch). 탐정넷·HAS·향수 사업 저장소에 그대로 복사해 쓸 수 있게 프로젝트 이름은 환경변수로 받는다.
//
// 사용: node .github/scripts/gemini-uiux.mjs docs/team/UIUX-ASK-<주제>-<날짜>.md [...]
// 환경: GEMINI_API_KEY(필수, GitHub Secrets), GEMINI_MODEL(선택), PROJECT_NAME(선택), GEMINI_DRY_RUN=1(호출 없이 요청 내용만 출력)
import { readFile, writeFile, access } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { basename, dirname, join, extname } from 'node:path';

export const DEFAULT_MODEL = 'gemini-flash-latest';
export const MAX_IMAGES = 8;
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

export function replyPathFor(askPath) {
  const name = basename(askPath);
  if (!/^UIUX-ASK-.+\.md$/.test(name)) throw new Error(`질문지 이름이 아닙니다: ${askPath}`);
  return join(dirname(askPath), name.replace(/^UIUX-ASK-/, 'GEMINI-UIUX-'));
}

// 질문지에서 '브랜치 `...`'와 캡처 경로를 읽는다. 경로는 저장소 안의 상대 경로만, 이미지 확장자만 받는다.
export function parseAsk(text) {
  const branch = (text.match(/브랜치\s*`([A-Za-z0-9._\/-]+)`/) || [])[1] || null;
  const images = [];
  for (const m of text.matchAll(/`([A-Za-z0-9._\/-]+\.(?:png|jpe?g|webp))`/gi)) {
    let p = m[1];
    if (!p.includes('/')) continue; // '…-1280.png' 같은 줄임 표기는 위치를 알 수 없어 건너뜀
    if (p.startsWith('/') || p.split('/').includes('..')) continue;
    if (!images.includes(p)) images.push(p);
  }
  return { branch, images: images.slice(0, MAX_IMAGES) };
}

export function buildPrompt(project, askPath, askText, imagePaths) {
  return [
    `당신은 '재미(Gemini)'이고, ${project} 팀의 UI/UX 담당 의견자입니다. 클로(Claude)가 구현한 화면에 대해 질문지를 보냈습니다.`,
    '규칙:',
    '1. 질문지의 질문에 번호대로 답하세요. 각 답은 결론 한 줄 + 이유 1~3줄 + (필요하면) 구체적 수정안(문구·크기·순서·색상 값).',
    '2. 첨부 캡처는 합성 자료로 찍은 실제 브라우저 화면입니다. 캡처에서 직접 보이는 것만 근거로 쓰고, 보이지 않는 것은 "캡처로 확인 불가"라고 쓰세요.',
    '3. 고객보호 안내·개인정보 안내·권한 표시·필수 확인(체크·설명)을 없애거나 접어서 가리는 제안은 하지 마세요. 그런 방향이 낫다고 보면 "순태씨 결정 필요"로 따로 적으세요.',
    '4. 접근성 기준: 글자 12px 이상, #333 이상 진한 글자색, 연회색 작은 도움말 금지, 터치 대상 44px 이상, 360px 폭 가로 넘침 없음.',
    '5. 질문 밖에서 꼭 필요한 의견은 "추가 의견"에 3개 이내로.',
    '6. 한국어로, 쉬운 말로 답하세요. 법률 판단은 하지 마세요.',
    '출력 형식(마크다운):',
    '## 답변\n1. ...\n2. ...\n## 추가 의견\n- ...\n## 순태씨 결정 필요\n- (없으면 "없음")',
    '',
    `질문지 파일: ${askPath}`,
    `첨부 캡처: ${imagePaths.length ? imagePaths.join(', ') : '없음'}`,
    '--- 질문지 원문 ---',
    askText
  ].join('\n');
}

export function replyFile({ askPath, model, at, images, missing, body }) {
  return [
    'STATUS: GEMINI_REPLIED',
    `ASK: ${askPath}`,
    `MODEL: ${model}`,
    `REPLIED: ${at}`,
    `IMAGES: ${images.length ? images.join(', ') : '없음'}${missing.length ? ` (읽지 못함: ${missing.join(', ')})` : ''}`,
    'NOTE: GitHub Actions 자동 회신(재미). 클로는 고객보호·개인정보·권한·필수 확인을 가리는 의견은 반영하지 않고 순태씨에게 묻는다.',
    '',
    `# 재미 회신 — ${basename(askPath).replace(/^UIUX-ASK-|\.md$/g, '')}`,
    '',
    body.trim(),
    ''
  ].join('\n');
}

// 캡처는 질문지의 작업 브랜치에 있다. 먼저 현재 작업 트리, 없으면 origin/<branch> 에서 읽는다.
function readImage(path, branch, git = execFileSync) {
  return readFile(path).catch(() => {
    if (!branch) throw new Error('no branch');
    return git('git', ['show', `origin/${branch}:${path}`], { maxBuffer: MAX_IMAGE_BYTES * 2 });
  });
}

export async function geminiCall({ key, model, prompt, images, fetchImpl = fetch }) {
  const parts = [{ text: prompt }, ...images.map(i => ({ inline_data: { mime_type: i.mime, data: i.data.toString('base64') } }))];
  const res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { temperature: 0.4 } })
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Gemini API ${res.status}: ${json?.error?.message || 'unknown error'}`);
  const text = (json.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
  if (!text) throw new Error('Gemini API: 빈 답변');
  return text;
}

export async function answerAsk(askPath, { env = process.env, fetchImpl = fetch, git = execFileSync, now = () => new Date() } = {}) {
  const out = replyPathFor(askPath);
  if (await access(out).then(() => true, () => false)) return { askPath, skipped: 'already-replied', out };
  const askText = await readFile(askPath, 'utf8');
  const { branch, images: wanted } = parseAsk(askText);
  if (branch) { try { git('git', ['fetch', '--quiet', '--depth=1', 'origin', `+refs/heads/${branch}:refs/remotes/origin/${branch}`]); } catch {} }
  const images = [], missing = [];
  for (const p of wanted) {
    const mime = MIME[extname(p).toLowerCase()];
    try { const data = await readImage(p, branch, git); if (data.length > MAX_IMAGE_BYTES) throw new Error('too big'); images.push({ path: p, mime, data }); }
    catch { missing.push(p); }
  }
  const project = env.PROJECT_NAME || '프로젝트';
  const model = env.GEMINI_MODEL || DEFAULT_MODEL;
  const prompt = buildPrompt(project, askPath, askText, images.map(i => i.path));
  if (env.GEMINI_DRY_RUN === '1') return { askPath, dryRun: true, out, model, images: images.map(i => i.path), missing, promptChars: prompt.length };
  if (!env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY 가 없습니다(저장소 Settings → Secrets → Actions 에 순태씨가 넣어야 함).');
  const body = await geminiCall({ key: env.GEMINI_API_KEY, model, prompt, images, fetchImpl });
  const at = now().toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).slice(0, 16) + ' KST';
  await writeFile(out, replyFile({ askPath, model, at, images: images.map(i => i.path), missing, body }));
  return { askPath, out, model, images: images.map(i => i.path), missing };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = process.argv.slice(2).filter(f => /UIUX-ASK-.+\.md$/.test(f));
  if (!files.length) { console.log('처리할 질문지 없음'); process.exit(0); }
  let failed = 0;
  for (const f of files) {
    try { console.log(JSON.stringify(await answerAsk(f))); }
    catch (e) { failed++; console.error(`${f}: ${e.message}`); }
  }
  process.exit(failed ? 1 : 0);
}
