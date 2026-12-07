#!/usr/bin/env node
// チャット型の AI (Gemini アプリなど) に章を校正させるための受け渡しツール。
//
//   node tools/review.mjs next                    まだ draft が残る章を一覧する
//   node tools/review.mjs prompt <章ファイル>     校正の依頼文と章を標準出力へ (| pbcopy で貼り付け用に)
//   node tools/review.mjs apply <章ファイル> [--by <名前>] < 返答
//                                                 AI の返答から章を取り出し、検査してから上書きする
//
// apply は、チャット経由のコピーで壊れやすいところ (frontmatter、ポストの id と順序、
// verified の付与) を機械的に確かめ、壊れていれば何も書き換えない。
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, basename, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = join(ROOT, 'content');
const [cmd, target, ...rest] = process.argv.slice(2);

const die = (msg) => {
  console.error(`ERROR ${msg}`);
  process.exit(1);
};

const chapterFiles = () =>
  readdirSync(CONTENT)
    .filter((d) => /^\d+-/.test(d))
    .sort()
    .flatMap((d) =>
      readdirSync(join(CONTENT, d))
        .filter((f) => /^\d+-.+\.md$/.test(f))
        .sort()
        .map((f) => join(CONTENT, d, f)),
    );

// 章の骨格。取り込み前後で一致しなければならない部分
const skeleton = (src) => {
  const fm = src.match(/^---\n([\s\S]*?)\n---\n/);
  return {
    frontmatter: fm ? fm[1].trim() : null,
    posts: [...src.matchAll(/^## (?!まとめ$)(.+)$/gm)].map((m) => m[1].trim()),
    statuses: [...src.matchAll(/^status:\s*(\S+)/gm)].map((m) => m[1]),
  };
};

const resolveChapter = (p) => {
  if (!p) die('章ファイルを指定してください (例: content/06-webauthn/02-basics.md)');
  const abs = p.startsWith('/') ? p : join(process.cwd(), p);
  if (!existsSync(abs)) die(`見つかりません: ${p}`);
  return abs;
};

if (cmd === 'next') {
  for (const f of chapterFiles()) {
    const { statuses } = skeleton(readFileSync(f, 'utf8'));
    const draft = statuses.filter((s) => s === 'draft').length;
    if (draft) console.log(`${relative(ROOT, f)}  draft ${draft}/${statuses.length}`);
  }
} else if (cmd === 'prompt') {
  const file = resolveChapter(target);
  const prompt = readFileSync(join(ROOT, 'tools/review-prompt.md'), 'utf8');
  process.stdout.write(`${prompt}\n\`\`\`\`markdown\n${readFileSync(file, 'utf8').trimEnd()}\n\`\`\`\`\n`);
} else if (cmd === 'apply') {
  const file = resolveChapter(target);
  const byIdx = rest.indexOf('--by');
  const by = byIdx >= 0 ? rest[byIdx + 1] : 'unknown';
  const reply = readFileSync(0, 'utf8').replace(/\r\n/g, '\n');
  if (!reply.trim()) die('返答が空です。AI の返答を標準入力で渡してください (pbpaste | ...)');

  // 4 つ以上のバッククォートで囲まれた最も長いブロックを章とみなす。
  // 3 つで囲まれてしまった場合にも備えて、frontmatter で始まるブロックを優先する
  const blocks = [...reply.matchAll(/^(`{3,})[^\n]*\n([\s\S]*?)\n\1\s*$/gm)].map((m) => m[2]);
  let body = blocks.filter((b) => b.trimStart().startsWith('---')).sort((a, b) => b.length - a.length)[0];
  // Gemini アプリのコピーボタンはコードブロックの囲みを外してコピーするので、
  // 囲みがなければ frontmatter (--- の次の行が id:) から末尾までを章とみなす
  if (!body) {
    const start = reply.search(/^---\n(?=id:)/m);
    if (start >= 0) body = reply.slice(start).replace(/\n`{3,}\s*$/, '');
  }
  if (!body) die('返答に、--- と id: で始まる章が見つかりません');
  const report = reply.slice(0, reply.indexOf(body)).replace(/^`{3,}[^\n]*\n?$/m, '').trim();

  const before = skeleton(readFileSync(file, 'utf8'));
  const after = skeleton(body);
  if (after.frontmatter !== before.frontmatter) die('frontmatter (先頭の --- の部分) が変わっています');
  if (after.posts.join() !== before.posts.join()) {
    die(`ポストの id か順序が変わっています\n  前: ${before.posts.join(', ')}\n  後: ${after.posts.join(', ')}`);
  }
  if (after.statuses.length !== after.posts.length) die('status: の行がないポストがあります');
  if (after.statuses.some((s) => s === 'verified' && !before.statuses.includes('verified'))) {
    die('status: verified が付いています (人が確認したときだけ使う)');
  }
  if (after.statuses.some((s) => !['draft', 'reviewed', 'verified'].includes(s))) die('status の値が不正です');

  const original = readFileSync(file, 'utf8');
  writeFileSync(file, `${body.trimEnd()}\n`);
  try {
    execFileSync('node', [join(ROOT, 'tools/build.mjs'), '--lint', '--topic', basename(dirname(file))], { stdio: 'inherit' });
  } catch {
    writeFileSync(file, original);
    die('lint でエラーが出たので元に戻しました。返答を直して (または AI に直させて) もう一度');
  }

  // 校正の報告は後から人や別のエージェントが照合できるよう残す
  const reportDir = join(ROOT, 'reviews', basename(dirname(file)));
  mkdirSync(reportDir, { recursive: true });
  const reportFile = join(reportDir, `${basename(file, '.md')}.${by}.md`);
  writeFileSync(reportFile, `# ${relative(ROOT, file)} の校正報告 (${by})\n\n${report || '(報告なし)'}\n`);

  const reviewed = after.statuses.filter((s) => s === 'reviewed').length;
  console.log(`取り込みました: ${relative(ROOT, file)} (reviewed ${reviewed}/${after.posts.length})`);
  console.log(`報告: ${relative(ROOT, reportFile)}`);
  console.log('差分は git diff で確かめ、問題なければ node tools/build.mjs で topics/ を生成する');
} else {
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 9).join('\n').replace(/^\/\/ ?/gm, ''));
}
