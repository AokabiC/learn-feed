#!/usr/bin/env node
// content/ の Markdown 原稿を検査し、アプリが読む topics/*.json を生成する
//
//   node tools/build.mjs          検査して topics/ を書き出す
//   node tools/build.mjs --check  検査して、topics/ が原稿と一致しているかも確かめる (CI 用)
//   node tools/build.mjs --lint [--topic 07-oauth]  検査だけ (書き出さない)
//
// 原稿の書き方は content/README.md を参照。依存ライブラリは使わない (Node だけで動かすため)

import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = join(ROOT, 'content');
const OUT = join(ROOT, 'topics');

const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const STATUSES = ['draft', 'reviewed', 'verified'];
const LIMITS = { text: 400, choice: 50 };

const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);

// ---------- 小さな構文解析 ----------

// 先頭の --- で囲まれた key: value を読む。値は文字列か数値だけ (配列などは使わない)
function frontmatter(src, where) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) { err(where, '先頭に --- で囲んだ frontmatter がありません'); return { meta: {}, body: src }; }
  const meta = {};
  for (const line of m[1].split('\n')) {
    if (!line.trim()) continue;
    const kv = line.match(/^([a-z_]+):\s*(.*)$/);
    if (!kv) { err(where, `frontmatter の行を読めません: ${line}`); continue; }
    let v = kv[2].trim().replace(/^"(.*)"$/, '$1');
    meta[kv[1]] = /^-?\d+$/.test(v) ? Number(v) : v;
  }
  return { meta, body: src.slice(m[0].length) };
}

// 行の配列を、指定した見出し (例: "## ") ごとに分ける
function splitByHeading(lines, prefix) {
  const out = [];
  let cur = null;
  for (const line of lines) {
    if (line.startsWith(prefix)) { cur = { heading: line.slice(prefix.length).trim(), lines: [] }; out.push(cur); }
    else {
      // 最初の見出しより前の行は heading: null の 1 つの塊にまとめる
      if (!cur) { cur = { heading: null, lines: [] }; out.push(cur); }
      cur.lines.push(line);
    }
  }
  return out.filter((s) => s.heading !== null || s.lines.some((l) => l.trim()));
}

const trimBlank = (lines) => {
  const a = [...lines];
  while (a.length && !a[0].trim()) a.shift();
  while (a.length && !a[a.length - 1].trim()) a.pop();
  return a;
};

// "- " で始まる箇条書きを読む。2 文字以上の字下げで続く行 (空行をはさんでもよい) は同じ項目
function listItems(lines, where) {
  const items = [];
  let cur = null;
  for (const line of lines) {
    if (line.startsWith('- ')) { cur = [line.slice(2)]; items.push(cur); continue; }
    if (!line.trim()) { cur?.push(''); continue; }
    if (cur && /^ {2,}/.test(line)) { cur.push(line.replace(/^ {2}/, '')); continue; }
    err(where, `箇条書きの外にある行です (続きの行は 2 文字字下げ): ${line.slice(0, 40)}`);
  }
  return items.map((it) => trimBlank(it).join('\n'));
}

// 問題: "Q: 問い" → "- [x] 正解" / "- [ ] 誤答" → "A: 解説"
function quizzes(lines, where) {
  const out = [];
  let q = null;
  let mode = null;
  const flush = () => {
    if (!q) return;
    const w = `${where} の問題「${q.q.slice(0, 20)}」`;
    q.a = trimBlank(q.a).join('\n');
    const correct = q.opts.filter((o) => o.ok);
    if (!q.a) err(w, 'A: (解説) がありません');
    // 解説は「正解の理由」と「誤答がなぜ違うか」の両方を書く。短すぎるとどちらかが抜けている
    else if (q.a.length < 40) warn(w, `解説が短すぎます (${q.a.length} 文字)。正解の理由と誤答の誤りを書く`);
    if (q.opts.length && correct.length !== 1) err(w, `正解 [x] はちょうど 1 つにしてください (現在 ${correct.length})`);
    if (q.opts.length && q.opts.length !== 4) warn(w, `選択肢は 4 つを推奨 (現在 ${q.opts.length})`);
    if (new Set(q.opts.map((o) => o.t)).size !== q.opts.length) err(w, '選択肢が重複しています');
    for (const o of q.opts) if (o.t.length > LIMITS.choice) warn(w, `選択肢が ${LIMITS.choice} 文字を超えています: ${o.t}`);
    const quiz = { q: q.q, a: q.a };
    // アプリは choices[0] を正解として扱う (表示時に並びを混ぜる)
    if (q.opts.length) quiz.choices = [...correct, ...q.opts.filter((o) => !o.ok)].map((o) => o.t);
    out.push(quiz);
    q = null;
  };
  for (const line of lines) {
    if (line.startsWith('Q: ')) { flush(); q = { q: line.slice(3).trim(), opts: [], a: [] }; mode = 'q'; continue; }
    if (!q) { if (line.trim()) err(where, `問題は "Q: " で始めてください: ${line.slice(0, 40)}`); continue; }
    const opt = line.match(/^- \[( |x)\] (.+)$/);
    if (opt && mode !== 'a') { q.opts.push({ ok: opt[1] === 'x', t: opt[2].trim() }); mode = 'opt'; continue; }
    if (line.startsWith('A: ')) { q.a.push(line.slice(3)); mode = 'a'; continue; }
    if (mode === 'a') { q.a.push(line); continue; }
    if (mode === 'q' && line.trim()) { q.q += '\n' + line.trim(); continue; }
    if (line.trim()) err(where, `問題の中で読めない行です: ${line.slice(0, 40)}`);
  }
  flush();
  return out;
}

function sources(lines, where) {
  return listItems(lines, where).map((it) => {
    const m = it.match(/^\[([^\]]+)\]\((\S+)\)(?:\s*[—-]\s*([\s\S]+))?$/);
    if (!m) { err(where, `出典は "- [タイトル](URL) — 何の根拠か" の形にしてください: ${it.slice(0, 60)}`); return null; }
    if (!/^https:\/\//.test(m[2])) err(where, `出典の URL は https にしてください: ${m[2]}`);
    const s = { title: m[1], url: m[2] };
    if (m[3]) s.note = m[3].trim();
    return s;
  }).filter(Boolean);
}

// ---------- 章ファイル ----------

function parseChapter(file, topicId) {
  const where = file.replace(ROOT + '/', '');
  const { meta, body } = frontmatter(readFileSync(file, 'utf8'), where);
  if (!ID_RE.test(meta.id ?? '')) err(where, `章の id が不正です: ${meta.id}`);
  if (!meta.title) err(where, '章の title がありません');
  const chapter = { id: meta.id, title: meta.title };
  const posts = [];

  for (const sec of splitByHeading(body.split('\n'), '## ')) {
    if (sec.heading === null) { err(where, `最初の "## " 見出しより前に本文があります: ${sec.lines[0].slice(0, 40)}`); continue; }
    if (sec.heading === 'まとめ') {
      const lines = trimBlank(sec.lines);
      const q = lines.find((l) => l.startsWith('Q: '));
      if (!q) { err(where, 'まとめに "Q: " がありません'); continue; }
      const points = listItems(lines.filter((l) => l !== q), `${where} のまとめ`);
      if (points.length < 2) warn(where, 'まとめの要点は 2〜4 個を推奨');
      chapter.explain = { q: q.slice(3).trim(), points };
      continue;
    }
    const pid = sec.heading;
    const pw = `${where} の ${pid}`;
    if (!ID_RE.test(pid)) { err(pw, 'ポストの見出しは "## <id>" (英小文字・数字・ハイフン) にしてください'); continue; }
    const post = { id: pid, chapter: chapter.id };
    const parts = splitByHeading(sec.lines, '### ');
    // 見出し直後の status 行と本文
    const head = parts[0]?.heading === null ? parts.shift().lines : [];
    let bodyLines = trimBlank(head);
    const st = bodyLines[0]?.match(/^status:\s*(\S+)\s*$/);
    if (st) { post.status = st[1]; bodyLines = trimBlank(bodyLines.slice(1)); }
    else err(pw, '見出しの次の行に "status: draft" などを書いてください');
    if (post.status && !STATUSES.includes(post.status)) err(pw, `status は ${STATUSES.join(' / ')} のどれかにしてください`);
    post.text = bodyLines.join('\n');
    if (!post.text) err(pw, '本文がありません');
    if (post.text.length > LIMITS.text) warn(pw, `本文が ${LIMITS.text} 文字を超えています (${post.text.length})。続きはスレッドへ`);
    for (const p of parts) {
      if (p.heading === 'スレッド') post.thread = listItems(trimBlank(p.lines), `${pw} のスレッド`);
      else if (p.heading === '出典') post.sources = sources(trimBlank(p.lines), `${pw} の出典`);
      else if (p.heading === '問題') post.quiz = quizzes(trimBlank(p.lines), pw);
      else err(pw, `知らない小見出しです: ### ${p.heading} (使えるのは スレッド / 出典 / 問題)`);
    }
    if (!post.sources?.length) warn(pw, '出典がありません');
    if (!post.quiz?.length) warn(pw, '問題がありません');
    posts.push(post);
  }
  return { chapter, posts };
}

// ---------- トピック ----------

function buildTopic(dir) {
  const where = `content/${dir}`;
  const topicFile = join(CONTENT, dir, '_topic.md');
  if (!existsSync(topicFile)) { err(where, '_topic.md がありません'); return null; }
  const { meta, body } = frontmatter(readFileSync(topicFile, 'utf8'), `${where}/_topic.md`);
  if (!ID_RE.test(meta.id ?? '')) err(where, `トピックの id が不正です: ${meta.id}`);
  for (const k of ['title', 'icon', 'color', 'description']) if (meta[k] === undefined) err(`${where}/_topic.md`, `${k} がありません`);
  const topic = { id: meta.id, title: meta.title, icon: meta.icon, color: meta.color, description: meta.description, level: meta.level, chapters: [], posts: [] };
  const files = readdirSync(join(CONTENT, dir)).filter((f) => /^\d+-.+\.md$/.test(f)).sort();
  if (!files.length) err(where, '章のファイル (01-xxx.md) がありません');
  const ids = new Set();
  for (const f of files) {
    const { chapter, posts } = parseChapter(join(CONTENT, dir, f), topic.id);
    if (topic.chapters.some((c) => c.id === chapter.id)) err(`${where}/${f}`, `章の id が重複しています: ${chapter.id}`);
    topic.chapters.push(chapter);
    for (const p of posts) {
      if (ids.has(p.id)) err(`${where}/${f}`, `ポストの id が重複しています: ${p.id}`);
      ids.add(p.id);
      topic.posts.push(p);
    }
  }
  // 本文 (_topic.md の frontmatter より下) は構成メモとしてだけ使い、アプリには出さない
  void body;
  return topic;
}

// ---------- 実行 ----------

const args = process.argv.slice(2);
const check = args.includes('--check');
// --lint: 検査だけして書き出さない。--topic <dir>: そのトピックだけ検査する (--lint と組み合わせる)
const lint = args.includes('--lint') || args.includes('--topic');
const only = args.includes('--topic') ? args[args.indexOf('--topic') + 1] : null;
const dirs = readdirSync(CONTENT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && /^\d+-/.test(d.name) && (!only || d.name === only))
  .map((d) => d.name).sort();
if (only && !dirs.length) { console.error(`content/${only} がありません`); process.exit(1); }
const built = dirs.map(buildTopic).filter(Boolean);
const topicIds = new Set();
for (const t of built) {
  if (topicIds.has(t.id)) err('content', `トピックの id が重複しています: ${t.id}`);
  topicIds.add(t.id);
}

const files = new Map(built.map((t) => [`${t.id}.json`, JSON.stringify(t, null, 1) + '\n']));
files.set('index.json', JSON.stringify({ topics: built.map((t) => `${t.id}.json`) }, null, 2) + '\n');

if (check) {
  for (const [name, json] of files) {
    const p = join(OUT, name);
    if (!existsSync(p) || readFileSync(p, 'utf8') !== json) err(`topics/${name}`, '原稿と一致しません。node tools/build.mjs を実行してください');
  }
  for (const f of existsSync(OUT) ? readdirSync(OUT) : []) if (!files.has(f)) err(`topics/${f}`, '原稿にないファイルです');
}

const posts = built.reduce((n, t) => n + t.posts.length, 0);
const byStatus = Object.fromEntries(STATUSES.map((s) => [s, built.reduce((n, t) => n + t.posts.filter((p) => p.status === s).length, 0)]));
for (const w of warnings) console.warn(`WARN  ${w}`);
for (const e of errors) console.error(`ERROR ${e}`);
console.log(`${built.length} トピック / ${posts} ポスト (${STATUSES.map((s) => `${s} ${byStatus[s]}`).join(', ')}) / 警告 ${warnings.length} / エラー ${errors.length}`);
if (errors.length) process.exit(1);

if (!check && !lint) {
  if (existsSync(OUT)) rmSync(OUT, { recursive: true });
  mkdirSync(OUT);
  for (const [name, json] of files) writeFileSync(join(OUT, name), json);
  console.log(`topics/ に ${files.size} ファイルを書き出しました`);
}
