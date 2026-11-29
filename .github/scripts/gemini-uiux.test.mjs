// 오프라인 시험(실제 API 호출 0): node --test .github/scripts/gemini-uiux.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseAsk, replyPathFor, buildPrompt, answerAsk, DEFAULT_MODEL } from './gemini-uiux.mjs';

const ASK = "# 재미에게 — 시험 (2026-11-29)\n- 브랜치 `work/claude-x-20261129` · 합성 캡처: `docs/team/evidence/x/a-360.png`, `b-1280.png`, `../secret.png`, `/etc/x.png`, `docs/team/evidence/x/a-360.png`\n질문\n1. 괜찮나요?\n";

test('질문지에서 브랜치와 안전한 캡처 경로만 읽는다', () => {
  const r = parseAsk(ASK);
  assert.equal(r.branch, 'work/claude-x-20261129');
  assert.deepEqual(r.images, ['docs/team/evidence/x/a-360.png']);
});

test('회신 파일 이름은 질문지 이름에서만 만든다', () => {
  assert.equal(replyPathFor('docs/team/UIUX-ASK-x-20261129.md'), 'docs/team/GEMINI-UIUX-x-20261129.md');
  assert.throws(() => replyPathFor('docs/team/CLAUDE-LATEST.md'));
});

test('프롬프트에 고객보호 기준과 결정 분리 규칙이 들어간다', () => {
  const p = buildPrompt('탐정넷', 'docs/team/UIUX-ASK-x.md', ASK, []);
  assert.match(p, /고객보호 안내.*가리는 제안은 하지 마세요/);
  assert.match(p, /순태씨 결정 필요/);
  assert.match(p, /12px/);
});

async function repo() {
  const dir = await mkdtemp(join(tmpdir(), 'gem-'));
  await mkdir(join(dir, 'docs/team/evidence/x'), { recursive: true });
  await writeFile(join(dir, 'docs/team/UIUX-ASK-x-20261129.md'), ASK);
  await writeFile(join(dir, 'docs/team/evidence/x/a-360.png'), Buffer.from([137, 80, 78, 71]));
  return dir;
}
const noGit = () => { throw new Error('no git'); };

test('키가 없으면 호출하지 않고 실패한다', async () => {
  const dir = await repo(); const cwd = process.cwd(); process.chdir(dir);
  try {
    let calls = 0;
    await assert.rejects(answerAsk('docs/team/UIUX-ASK-x-20261129.md', { env: {}, git: noGit, fetchImpl: async () => { calls++; } }), /GEMINI_API_KEY/);
    assert.equal(calls, 0);
  } finally { process.chdir(cwd); }
});

test('API 한 번 호출(키는 헤더, 이미지 첨부) → 회신 파일, 이미 있으면 다시 묻지 않음', async () => {
  const dir = await repo(); const cwd = process.cwd(); process.chdir(dir);
  try {
    const seen = [];
    const fetchImpl = async (url, opt) => { seen.push({ url, opt }); return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '## 답변\n1. 좋아요.' }] } }] }) }; };
    const env = { GEMINI_API_KEY: 'k-test', PROJECT_NAME: '탐정넷' };
    const r = await answerAsk('docs/team/UIUX-ASK-x-20261129.md', { env, fetchImpl, git: noGit, now: () => new Date('2026-11-29T06:00:00Z') });
    assert.equal(seen.length, 1);
    assert.match(seen[0].url, new RegExp(`models/${DEFAULT_MODEL}:generateContent$`));
    assert.doesNotMatch(seen[0].url, /k-test/);
    assert.equal(seen[0].opt.headers['x-goog-api-key'], 'k-test');
    const parts = JSON.parse(seen[0].opt.body).contents[0].parts;
    assert.equal(parts.length, 2); assert.equal(parts[1].inline_data.mime_type, 'image/png');
    const out = await readFile(r.out, 'utf8');
    assert.match(out, /^STATUS: GEMINI_REPLIED/); assert.match(out, /REPLIED: 2026-11-29 15:00 KST/); assert.match(out, /1\. 좋아요\./);
    const again = await answerAsk('docs/team/UIUX-ASK-x-20261129.md', { env, fetchImpl, git: noGit });
    assert.equal(again.skipped, 'already-replied'); assert.equal(seen.length, 1);
  } finally { process.chdir(cwd); }
});

test('API 오류는 회신 파일을 만들지 않는다', async () => {
  const dir = await repo(); const cwd = process.cwd(); process.chdir(dir);
  try {
    const fetchImpl = async () => ({ ok: false, status: 429, json: async () => ({ error: { message: 'quota' } }) });
    await assert.rejects(answerAsk('docs/team/UIUX-ASK-x-20261129.md', { env: { GEMINI_API_KEY: 'k' }, fetchImpl, git: noGit }), /429: quota/);
    await assert.rejects(readFile('docs/team/GEMINI-UIUX-x-20261129.md'));
  } finally { process.chdir(cwd); }
});
