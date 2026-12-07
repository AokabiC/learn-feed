// Learn Feed: X のタイムラインのように眺めているだけで学べる静的 PWA
// 読んだポストは、あとで「投票」の形の確認問題として戻ってくる (間隔反復)
// 進捗はサーバーに送らず、端末の localStorage にだけ保存する

const STORE_KEY = 'learn-feed:v2';
const OLD_STORE_KEY = 'learn-feed:v1';
const BATCH = 10;
const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;
// この時間 (ms) 以上、ポストの大部分が画面に出ていたら「読んだ」とみなす
const READ_DWELL = 1500;
// 読んでから最初に投票で確認するまでの時間。直後だと思い出す練習にならないので少しあける
const FIRST_REVIEW = 30 * MIN;
// 投票を間違えたとき、もう一度出すまでの時間
const RELEARN_DELAY = 10 * MIN;
// この間隔 (日) を超えて覚えていたら「習得」とみなす
const MASTERED_DAYS = 21;
// 新しいポストを何件出すごとに投票を 1 件混ぜるか
const REVIEW_EVERY = 3;

const XP = { read: 2, correct: 10, wrong: 4, explain: 15 };
const LEVEL_NAMES = ['入口', 'L1 前提知識', 'L2 仕組み', 'L3 攻撃と防御', 'L4 設計と運用', 'L5 最前線'];

// ---------- 状態 ----------

const defaultState = () => ({
  srs: {},           // "topicId/postId" -> { iv: 間隔(日), ef: 易しさ, due: 次に出す時刻, n: 正解回数, lapses: 間違えた回数, seen: 初めて読んだ時刻 }
  explained: {},     // "topicId/chapterId" -> { at, score }
  bookmarks: {},     // "topicId/postId" -> いいねした時刻
  disabled: {},      // topicId -> true (タイムラインに流さない)
  customTopics: [],  // 端末から追加したトピック (JSON そのもの)
  log: {},           // "YYYY-MM-DD" (端末のローカル日付) -> { read, polls, correct, xp }
  xp: 0,
  goalXp: 100,       // 1 日の目標 XP
  mode: 'order',     // order: カリキュラム順 / shuffle: ランダム
});

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return { ...defaultState(), ...JSON.parse(raw) };
    return migrateV1();
  } catch {
    // プライベートブラウズなどで localStorage が使えなくても読めるようにする
    return defaultState();
  }
}

// v1 (既読フラグだけの形式) からの移行。既読は読んだことにして、数日後に投票で確認する
function migrateV1() {
  const s = defaultState();
  const raw = localStorage.getItem(OLD_STORE_KEY);
  if (!raw) return s;
  const old = JSON.parse(raw);
  for (const [k, at] of Object.entries(old.read ?? {})) s.srs[k] = { iv: 0, ef: 2.5, due: at + FIRST_REVIEW, n: 0, lapses: 0, seen: at };
  s.bookmarks = old.bookmarks ?? {};
  s.disabled = old.disabled ?? {};
  s.customTopics = old.customTopics ?? [];
  s.mode = old.mode ?? 'order';
  return s;
}

let state = loadState();

function saveState() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    toast('この端末では進捗を保存できません');
  }
}

const dayKey = (d = new Date()) => d.toLocaleDateString('sv');
const todayLog = () => {
  const l = (state.log[dayKey()] ??= {});
  // 古い形式 ({ n, xp }) の日も読めるよう、足りない項目を 0 で補う
  for (const f of ['read', 'polls', 'correct', 'xp']) l[f] ??= 0;
  return l;
};

// ---------- トピック ----------

/** @type {Map<string, any>} */
let topics = new Map();

function validateTopic(t) {
  if (!t || typeof t !== 'object') throw new Error('JSON がオブジェクトではありません');
  if (typeof t.id !== 'string' || !/^[a-z0-9-]+$/.test(t.id)) throw new Error('id は英小文字・数字・ハイフンで指定してください');
  if (typeof t.title !== 'string') throw new Error('title がありません');
  if (!Array.isArray(t.posts) || t.posts.length === 0) throw new Error('posts がありません');
  const seen = new Set();
  for (const p of t.posts) {
    if (typeof p.id !== 'string' || typeof p.text !== 'string') throw new Error('posts の各要素に id と text が必要です');
    if (seen.has(p.id)) throw new Error(`post の id が重複しています: ${p.id}`);
    seen.add(p.id);
  }
  return t;
}

async function loadTopics() {
  const next = new Map();
  try {
    const res = await fetch('topics/index.json', { cache: 'no-cache' });
    const list = await res.json();
    const loaded = await Promise.allSettled(list.topics.map(async (file) => {
      const r = await fetch(`topics/${file}`, { cache: 'no-cache' });
      return validateTopic(await r.json());
    }));
    for (const l of loaded) {
      if (l.status === 'fulfilled') next.set(l.value.id, { ...l.value, builtin: true });
      else console.warn(l.reason);
    }
  } catch (e) {
    console.warn('トピック一覧を読み込めませんでした', e);
  }
  // 端末で追加したトピックは同じ id の組み込みトピックより優先する
  for (const t of state.customTopics) {
    try { next.set(t.id, { ...validateTopic(t), builtin: false }); } catch (e) { console.warn(e); }
  }
  // レベル順 (入口 → L5) に並べる。同じレベルは index.json の順
  topics = new Map([...next.entries()].sort((a, b) => (a[1].level ?? 9) - (b[1].level ?? 9)));
}

const keyOf = (topicId, id) => `${topicId}/${id}`;

function findPost(k) {
  const [tid, pid] = k.split('/');
  const t = topics.get(tid);
  const p = t?.posts.find((x) => x.id === pid);
  return p ? { topic: t, post: p } : null;
}

function chapterOf(topic, chapterId) {
  return topic?.chapters?.find((c) => c.id === chapterId);
}

// 習熟度: new (未読) / learning (学習中) / mastered (習得)
function cardStatus(k) {
  const s = state.srs[k];
  if (!s) return 'new';
  return s.iv >= MASTERED_DAYS ? 'mastered' : 'learning';
}

function topicStats(topic, chapterId) {
  const posts = chapterId ? topic.posts.filter((p) => p.chapter === chapterId) : topic.posts;
  const st = { new: 0, learning: 0, mastered: 0, total: posts.length };
  for (const p of posts) st[cardStatus(keyOf(topic.id, p.id))]++;
  return st;
}

function inScope(k) {
  const f = findPost(k);
  if (!f) return false;
  if (filter) return f.topic.id === filter.topicId && (!filter.chapterId || f.post.chapter === filter.chapterId);
  return !state.disabled[f.topic.id];
}

function dueReviews(now = Date.now()) {
  return Object.entries(state.srs)
    .filter(([k, s]) => s.due <= now && inScope(k))
    .sort((a, b) => a[1].due - b[1].due)
    .map(([k]) => k);
}

// ---------- 間隔反復 (SM-2 を簡略化したもの) ----------

function markRead(k) {
  if (state.srs[k]) return false;
  const now = Date.now();
  state.srs[k] = { iv: 0, ef: 2.5, due: now + FIRST_REVIEW, n: 0, lapses: 0, seen: now };
  todayLog().read += 1;
  award(XP.read);
  saveState();
  return true;
}

function answer(k, correct) {
  const now = Date.now();
  const s = state.srs[k] ?? { iv: 0, ef: 2.5, due: now, n: 0, lapses: 0, seen: now };
  if (correct) {
    s.iv = s.iv === 0 ? 1 : Math.max(s.iv + 1, Math.round(s.iv * s.ef));
    s.ef = Math.min(3.0, s.ef + 0.05);
    s.n += 1;
    s.due = now + s.iv * DAY;
  } else {
    s.lapses += 1;
    s.ef = Math.max(1.3, s.ef - 0.2);
    s.iv = 0;
    s.due = now + RELEARN_DELAY;
  }
  state.srs[k] = s;
  const log = todayLog();
  log.polls += 1;
  if (correct) log.correct += 1;
  const gained = correct ? XP.correct : XP.wrong;
  award(gained);
  saveState();
  return { gained, mastered: s.iv >= MASTERED_DAYS };
}

// ---------- ゲーム要素 ----------

function award(xp) {
  const log = todayLog();
  const before = log.xp;
  log.xp += xp;
  state.xp += xp;
  if (before < state.goalXp && log.xp >= state.goalXp) setTimeout(celebrate, 350);
  updateHeader();
}

function streak() {
  // 目標を達成した日が何日続いているか。今日がまだ未達でも、昨日まで続いていれば途切れていない
  const met = (d) => (state.log[dayKey(d)]?.xp ?? 0) >= state.goalXp;
  let n = 0;
  const d = new Date();
  if (met(d)) n++;
  for (;;) {
    d.setDate(d.getDate() - 1);
    if (met(d)) n++; else break;
  }
  return n;
}

const levelOf = (xp) => Math.floor(Math.sqrt(xp / 40)) + 1;
const xpForLevel = (lv) => 40 * (lv - 1) ** 2;

function haptic(ms = 12) {
  try { navigator.vibrate?.(ms); } catch { /* 振動に対応していない端末では何もしない */ }
}

function floatText(text, x, y, color) {
  const el = document.createElement('div');
  el.className = 'float';
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  if (color) el.style.color = color;
  $('#fx').appendChild(el);
  setTimeout(() => el.remove(), 900);
}

function celebrate() {
  haptic([20, 40, 20]);
  const fx = $('#fx');
  const colors = ['#1d9bf0', '#00ba7c', '#f91880', '#ffad1f', '#7856ff'];
  for (let i = 0; i < 60; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = `${Math.random() * 100}vw`;
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = `${Math.random() * 0.3}s`;
    c.style.setProperty('--dx', `${(Math.random() - 0.5) * 200}px`);
    fx.appendChild(c);
    setTimeout(() => c.remove(), 2200);
  }
  toast(`今日の目標を達成！ 🔥 ${streak()} 日連続`);
}

function ringSvg(done, goal) {
  const r = 14;
  const c = 2 * Math.PI * r;
  const pct = Math.min(1, done / goal);
  return `<svg viewBox="0 0 36 36" class="ring"><circle cx="18" cy="18" r="${r}" class="ring-bg"/><circle cx="18" cy="18" r="${r}" class="ring-fg ${pct >= 1 ? 'is-done' : ''}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}"/></svg>`;
}

function updateHeader() {
  const el = $('#goal-ring');
  if (!el) return;
  const x = todayLog().xp;
  el.innerHTML = `${ringSvg(x, state.goalXp)}<span class="ring-label">${x >= state.goalXp ? '🔥' : Math.round((x / state.goalXp) * 100) + '%'}</span>`;
  el.title = `今日 ${x} XP / 目標 ${state.goalXp} XP`;
  const st = $('#streak');
  if (st) st.textContent = `🔥 ${streak()}`;
}

// ---------- タイムラインの組み立て ----------

// 絞り込み (トピック・章) はセッション内だけ保持する
let filter = null; // { topicId, chapterId? }
// 表示中のポスト。同じポストを二重に出さないために持つ ("種類:キー")
const onScreen = new Set();

function seededRandom(seed) {
  let s = seed % 2147483647 || 1;
  return () => ((s = (s * 48271) % 2147483647) / 2147483647);
}

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

function shuffle(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function sourceTopics() {
  if (filter) return [...topics.values()].filter((t) => t.id === filter.topicId);
  return [...topics.values()].filter((t) => !state.disabled[t.id]);
}

// 未読のポストを、各トピックの順番は守りつつトピックを交互に混ぜて並べる
function freshQueue() {
  const queues = sourceTopics().map((t) =>
    t.posts
      .filter((p) => !filter?.chapterId || p.chapter === filter.chapterId)
      .map((p) => keyOf(t.id, p.id))
      .filter((k) => !state.srs[k]),
  );
  if (state.mode === 'shuffle') return shuffle(queues.flat(), seededRandom(Number(dayKey().replaceAll('-', ''))));
  const out = [];
  const idx = queues.map(() => 0);
  let remaining = queues.reduce((n, q) => n + q.length, 0);
  while (remaining > 0) {
    queues.forEach((q, i) => {
      if (idx[i] < q.length) { out.push(q[idx[i]++]); remaining--; }
    });
  }
  return out;
}

// 章のポストを全部読んだのに、まとめをまだやっていない章
function pendingExplains() {
  const out = [];
  for (const t of sourceTopics()) {
    for (const c of t.chapters ?? []) {
      if (!c.explain || state.explained[keyOf(t.id, c.id)]) continue;
      if (filter?.chapterId && filter.chapterId !== c.id) continue;
      const posts = t.posts.filter((p) => p.chapter === c.id);
      if (posts.length && posts.every((p) => state.srs[keyOf(t.id, p.id)])) out.push(keyOf(t.id, c.id));
    }
  }
  return out;
}

// 読み終えたあとも流れが途切れないよう、前に読んだポストを「おさらい」として混ぜる
function resurfaceQueue() {
  const seen = Object.keys(state.srs).filter((k) => inScope(k) && !onScreen.has(`n:${k}`) && !onScreen.has(`o:${k}`) && !onScreen.has(`r:${k}`));
  return shuffle(seen, Math.random);
}

// 次に出すポストを n 件選ぶ。読む・答えるたびに状態が変わるので、毎回その時点の状態から選び直す
let sinceReview = 0;
function nextItems(n) {
  const items = [];
  const reviews = dueReviews().filter((k) => !onScreen.has(`r:${k}`) && !onScreen.has(`o:${k}`));
  const fresh = freshQueue().filter((k) => !onScreen.has(`n:${k}`));
  const explains = pendingExplains().filter((k) => !onScreen.has(`e:${k}`));
  let old = null;
  while (items.length < n) {
    if (explains.length) { items.push({ type: 'explain', key: explains.shift() }); continue; }
    if (reviews.length && (sinceReview >= REVIEW_EVERY || !fresh.length)) {
      items.push({ type: 'review', key: reviews.shift() });
      sinceReview = 0;
      continue;
    }
    if (fresh.length) { items.push({ type: 'new', key: fresh.shift() }); sinceReview++; continue; }
    old ??= resurfaceQueue();
    if (!old.length) break;
    items.push({ type: 'old', key: old.shift() });
  }
  return items;
}

// ---------- 描画ヘルパー ----------

const $ = (sel, root = document) => root.querySelector(sel);

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// 本文の簡易記法: **太字** と `コード` だけ。HTML はすべてエスケープする
function rich(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

function safeUrl(u) {
  try {
    const url = new URL(u, location.href);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch { return null; }
}

function avatar(topic) {
  return `<div class="avatar" style="background:${esc(topic.color || '#1d9bf0')}">${esc(topic.icon || '📘')}</div>`;
}

function head(topic, post, badge) {
  const ch = chapterOf(topic, post?.chapter)?.title;
  return `<div class="post-head">
    <span class="post-name">${esc(topic.title)}</span>
    <span class="post-handle">${ch ? '· ' + esc(ch) : ''}</span>
    ${badge ? `<span class="badge ${badge.cls}">${badge.text}</span>` : ''}
  </div>`;
}

function likeBtn(k) {
  const on = !!state.bookmarks[k];
  return `<button class="act like ${on ? 'is-on' : ''}" data-like aria-label="いいね">${on ? '♥' : '♡'}</button>`;
}

function actions(topic, post, k) {
  const replies = post.thread?.length ?? 0;
  return `<div class="post-actions">
    <button class="act" data-open aria-label="スレッドを開く">💬 ${replies || ''}</button>
    ${likeBtn(k)}
    <button class="act" data-share aria-label="共有">↗</button>
  </div>`;
}

// 読むポスト (新しいもの・おさらい)
function readCard(topic, post, type) {
  const k = keyOf(topic.id, post.id);
  const badge = type === 'old' ? { cls: 'old', text: '🔁 おさらい' } : null;
  return `
  <article class="card" data-type="${type}" data-key="${esc(k)}">
    <div class="post">
      ${avatar(topic)}
      <div class="post-main">
        ${head(topic, post, badge)}
        <div class="post-text" data-open>${rich(post.text)}</div>
        ${actions(topic, post, k)}
      </div>
    </div>
  </article>`;
}

// 投票ポスト: 前に読んだポストの確認問題を 4 択で出す
function pollCard(topic, post) {
  const k = keyOf(topic.id, post.id);
  const s = state.srs[k];
  // 同じポストに問題が複数あるときは、答えた回数ごとに順番に出す
  const qi = (s.n + s.lapses) % post.quiz.length;
  const quiz = post.quiz[qi];
  let body;
  if (quiz.choices?.length >= 2) {
    // 並びは毎回変えるが、同じ出題のあいだは描画し直しても変わらないようにする
    const order = shuffle(quiz.choices.map((c, i) => ({ c, i })), seededRandom(hash(`${k}:${s.n}:${s.lapses}`)));
    body = `<div class="poll">${order.map(({ c, i }) => `<button class="poll-opt" data-choice="${i}"><span class="poll-fill"></span><span class="poll-label">${rich(c)}</span></button>`).join('')}</div>`;
  } else {
    // 選択肢がない問題は、答えを思い浮かべてから開き、合っていたかを自己申告する
    body = `<button class="poll-opt reveal" data-reveal><span class="poll-label">答えを思い浮かべたらタップ</span></button>`;
  }
  return `
  <article class="card" data-type="review" data-key="${esc(k)}" data-q="${qi}">
    <div class="post">
      ${avatar(topic)}
      <div class="post-main">
        ${head(topic, post, { cls: 'review', text: '📊 投票' })}
        <div class="quiz-q">${rich(quiz.q)}</div>
        ${body}
        <div class="poll-result" hidden></div>
        <div class="poll-meta">前に読んだポストから · ${s.n ? `${s.n} 回正解` : 'はじめての確認'}</div>
        ${actions(topic, post, k)}
      </div>
    </div>
  </article>`;
}

// 章のまとめ: 頭の中で説明してから要点を開き、言えたものをタップする (書かなくてよい)
function explainCard(topic, chapter) {
  const k = keyOf(topic.id, chapter.id);
  return `
  <article class="card explain" data-type="explain" data-key="${esc(k)}">
    <div class="post">
      ${avatar(topic)}
      <div class="post-main">
        ${head(topic, null, { cls: 'explain', text: '🧠 章のまとめ' })}
        <div class="explain-ch">${esc(chapter.title)} を読み終えました</div>
        <div class="quiz-q">${rich(chapter.explain.q)}</div>
        <button class="poll-opt reveal" data-explain-open><span class="poll-label">頭の中で説明してみたら、タップして要点を見る</span></button>
        <div class="explain-points" hidden>
          <p class="hint">言えた要点をタップ</p>
          ${chapter.explain.points.map((p, i) => `<button class="point" data-point="${i}">${rich(p)}</button>`).join('')}
          <div class="row">
            <button class="btn" data-explain-done>完了</button>
            <button class="btn secondary" data-explain-write>書いて Claude に採点してもらう</button>
          </div>
          <div class="explain-write" hidden>
            <textarea class="explain-input" rows="4" placeholder="自分の言葉で書いてみる"></textarea>
            <button class="btn secondary" data-explain-claude>採点用の文面をコピー</button>
          </div>
        </div>
      </div>
    </div>
  </article>`;
}

function renderItem(item) {
  if (item.type === 'explain') {
    const [tid, cid] = item.key.split('/');
    const t = topics.get(tid);
    const c = chapterOf(t, cid);
    if (!c) return '';
    onScreen.add(`e:${item.key}`);
    return explainCard(t, c);
  }
  const f = findPost(item.key);
  if (!f) return '';
  if (item.type === 'review' && f.post.quiz?.length) {
    onScreen.add(`r:${item.key}`);
    return pollCard(f.topic, f.post);
  }
  // 問題のないポストの復習は、おさらいとして読み直してもらう
  const type = item.type === 'new' ? 'new' : 'old';
  onScreen.add(`${type === 'new' ? 'n' : 'o'}:${item.key}`);
  return readCard(f.topic, f.post, type);
}

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.hidden = true; }, 2400);
}

// ---------- 読んだことの判定 ----------

// ポストの大部分が一定時間画面に出ていたら読んだとみなす。流し見でも学習が進むようにするため
let readObserver = null;
const dwellTimers = new Map();

function setupReadObserver() {
  readObserver?.disconnect();
  dwellTimers.forEach(clearTimeout);
  dwellTimers.clear();
  readObserver = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const el = e.target;
      // 長いポストは全体が収まらないので、画面の半分以上を占めていれば見えているとみなす
      const visible = e.intersectionRatio >= 0.6 || e.intersectionRect.height >= window.innerHeight * 0.5;
      if (visible && !dwellTimers.has(el)) {
        dwellTimers.set(el, setTimeout(() => onDwell(el), READ_DWELL));
      } else if (!visible && dwellTimers.has(el)) {
        clearTimeout(dwellTimers.get(el));
        dwellTimers.delete(el);
      }
    }
  }, { threshold: [0, 0.3, 0.6, 1] });
}

function onDwell(el) {
  dwellTimers.delete(el);
  readObserver.unobserve(el);
  const k = el.dataset.key;
  if (el.dataset.type === 'new') {
    if (markRead(k)) el.classList.add('is-read');
  } else if (el.dataset.type === 'old') {
    // おさらいで読み直したものは、復習の時期が来ていれば正解と同じ扱いにする
    const s = state.srs[k];
    if (s && s.due <= Date.now() && !findPost(k)?.post.quiz?.length) answer(k, true);
    el.classList.add('is-read');
  }
}

function observeNew(list) {
  for (const el of list.querySelectorAll('.card:not([data-observed])')) {
    el.dataset.observed = '1';
    if (el.dataset.type === 'new' || el.dataset.type === 'old') readObserver.observe(el);
  }
}

// ---------- 画面: ホーム ----------

let moreObserver = null;

function renderFeed() {
  setTitle('ホーム', `
    <button class="pill" data-mode-toggle title="出す順番">${state.mode === 'order' ? '📚 順番' : '🔀 シャッフル'}</button>
    <span class="streak" id="streak" title="目標を達成した連続日数"></span>
    <button class="goal-ring" id="goal-ring" data-tab-jump="stats"></button>`);
  updateHeader();

  onScreen.clear();
  sinceReview = 0;
  let bar = '';
  if (filter) {
    const t = topics.get(filter.topicId);
    const label = t ? t.title + (filter.chapterId ? ' / ' + (chapterOf(t, filter.chapterId)?.title ?? '') : '') : '';
    bar = `<div class="filterbar">絞り込み中 <span class="chip">${esc(label)} <button data-clear-filter aria-label="解除">✕</button></span></div>`;
  }
  $('#view').innerHTML = `<div class="ptr" id="ptr"><span class="ptr-icon">↓</span></div>` + bar +
    `<div id="feed-list"></div><div class="sentinel" id="sentinel"></div><div id="feed-end"></div>`;
  setupReadObserver();
  appendItems();

  moreObserver?.disconnect();
  moreObserver = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) appendItems(); }, { rootMargin: '800px' });
  moreObserver.observe($('#sentinel'));
}

function appendItems() {
  const list = $('#feed-list');
  if (!list) return;
  const items = nextItems(BATCH);
  if (items.length) list.insertAdjacentHTML('beforeend', items.map(renderItem).join(''));
  observeNew(list);
  $('#feed-end').innerHTML = list.children.length ? '' :
    `<div class="empty"><strong>まだ何もありません</strong>トピック画面でトピックをオンにしてください。</div>`;
}

// 引っ張って更新: 新しいポストを先頭に差し込む
function refreshFeed() {
  const list = $('#feed-list');
  if (!list) return;
  sinceReview = REVIEW_EVERY; // 更新直後は、来ている投票を先に見せる
  const items = nextItems(6);
  if (!items.length) { toast('新しいポストはありません'); return; }
  const html = items.map(renderItem).join('');
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  const nodes = [...tmp.children];
  nodes.forEach((n) => n.classList.add('incoming'));
  list.prepend(...nodes);
  observeNew(list);
  haptic();
  hideNewPill();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setupPullToRefresh() {
  let startY = null, pulling = false, dy = 0;
  const TH = 70;
  window.addEventListener('touchstart', (e) => {
    if (currentTab !== 'feed' || !$('#thread').hidden || window.scrollY > 0) return;
    startY = e.touches[0].clientY; pulling = false; dy = 0;
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (startY === null) return;
    dy = e.touches[0].clientY - startY;
    if (dy <= 0 || window.scrollY > 0) { startY = null; resetPtr(); return; }
    pulling = true;
    const ptr = $('#ptr');
    if (!ptr) return;
    const h = Math.min(100, dy * 0.5);
    ptr.style.height = `${h}px`;
    ptr.classList.toggle('ready', dy * 0.5 > TH * 0.7);
    ptr.querySelector('.ptr-icon').style.transform = `rotate(${Math.min(180, dy)}deg)`;
  }, { passive: true });
  window.addEventListener('touchend', () => {
    if (startY === null) return;
    const go = pulling && dy * 0.5 > TH * 0.7;
    startY = null;
    if (go) {
      const ptr = $('#ptr');
      ptr?.classList.add('loading');
      setTimeout(() => { resetPtr(); refreshFeed(); }, 450);
    } else resetPtr();
  });
}

function resetPtr() {
  const ptr = $('#ptr');
  if (!ptr) return;
  ptr.style.height = '0px';
  ptr.classList.remove('ready', 'loading');
}

// スクロール中に投票の時期が来たら、X のように「新しいポスト」を知らせる
function showNewPill(n) {
  let pill = $('#new-pill');
  if (!pill) {
    pill = document.createElement('button');
    pill.id = 'new-pill';
    pill.className = 'new-pill';
    pill.addEventListener('click', refreshFeed);
    document.body.appendChild(pill);
  }
  pill.textContent = `↑ 新しいポスト ${n} 件`;
  pill.hidden = false;
}

function hideNewPill() {
  const pill = $('#new-pill');
  if (pill) pill.hidden = true;
}

setInterval(() => {
  if (currentTab !== 'feed' || document.hidden) return;
  const n = dueReviews().filter((k) => !onScreen.has(`r:${k}`)).length;
  if (n > 0 && window.scrollY > 300) showNewPill(n);
}, 30 * 1000);

// ---------- 投票への回答 ----------

function pollAnswer(card, chosenBtn) {
  if (card.classList.contains('answered')) return;
  const k = card.dataset.key;
  const f = findPost(k);
  const quiz = f.post.quiz[Number(card.dataset.q)];
  const correct = chosenBtn.dataset.choice === '0';
  card.classList.add('answered');
  for (const b of card.querySelectorAll('.poll-opt')) {
    b.disabled = true;
    if (b.dataset.choice === '0') b.classList.add('is-correct');
    else if (b === chosenBtn) b.classList.add('is-wrong');
  }
  finishPoll(card, k, quiz, correct, chosenBtn);
}

function finishPoll(card, k, quiz, correct, anchor) {
  const { gained, mastered } = answer(k, correct);
  haptic(correct ? 12 : [10, 30, 10]);
  const r = anchor.getBoundingClientRect();
  floatText(`+${gained} XP`, r.left + r.width / 2, r.top, correct ? 'var(--read)' : 'var(--warn)');
  const res = card.querySelector('.poll-result');
  res.innerHTML = `<div class="poll-verdict ${correct ? 'ok' : 'ng'}">${correct ? (mastered ? '正解！ 習得 🎓' : '正解！') : 'おしい。10 分後にもう一度出ます'}</div><div class="poll-explain">${rich(quiz.a)}</div>`;
  res.hidden = false;
  // 答えたら同じポストを後でもう一度出せるようにする (カード自体は結果を見せたまま残す)
  onScreen.delete(`r:${k}`);
}

// ---------- 画面: トピック ----------

function stackBar(st) {
  const w = (n) => (st.total ? (n / st.total) * 100 : 0);
  return `<div class="progress stack"><span class="m" style="width:${w(st.mastered)}%"></span><span class="l" style="width:${w(st.learning)}%"></span></div>`;
}

function renderTopics() {
  setTitle('トピック', '');
  let html = '';
  let lastLevel;
  for (const t of topics.values()) {
    const lv = t.level ?? null;
    if (lv !== lastLevel) {
      html += `<div class="level-head">${esc(lv === null ? 'その他' : (LEVEL_NAMES[lv] ?? `L${lv}`))}</div>`;
      lastLevel = lv;
    }
    const st = topicStats(t);
    const chapters = (t.chapters ?? []).map((c) => {
      const cs = topicStats(t, c.id);
      const ex = c.explain && state.explained[keyOf(t.id, c.id)] ? ' 🧠' : '';
      return `<li><button data-filter-topic="${esc(t.id)}" data-filter-chapter="${esc(c.id)}">${esc(c.title)}${ex}</button><span class="count">${cs.mastered + cs.learning}/${cs.total}</span></li>`;
    }).join('');
    html += `
    <div class="topic">
      <div class="topic-head">
        ${avatar(t)}
        <button class="topic-title" data-filter-topic="${esc(t.id)}">${esc(t.title)}</button>
        <label class="switch" aria-label="タイムラインに流す"><input type="checkbox" data-enable="${esc(t.id)}" ${state.disabled[t.id] ? '' : 'checked'}><span></span></label>
      </div>
      ${t.description ? `<p class="topic-desc">${esc(t.description)}</p>` : ''}
      ${stackBar(st)}
      <div class="progress-label">習得 ${st.mastered} · 学習中 ${st.learning} · 未読 ${st.new}${t.builtin ? '' : ' · 端末で追加'}</div>
      <details><summary class="progress-label">章ごとに読む</summary><ul class="chapters">${chapters}</ul></details>
      ${t.builtin ? '' : `<div class="row" style="margin-top:8px"><button class="btn secondary" data-remove-topic="${esc(t.id)}">このトピックを削除</button></div>`}
    </div>`;
  }
  $('#view').innerHTML = html + `
    <div class="section">
      <h2>トピックを追加</h2>
      <p>決まった形式の JSON を URL かファイルで読み込むと、この端末に追加できます。全端末で使いたいトピックは、リポジトリの <code>topics/</code> に置いてください。</p>
      <div class="row"><input type="url" id="topic-url" placeholder="https://.../topic.json"><button class="btn" id="add-url">追加</button></div>
      <div class="row" style="margin-top:8px"><button class="btn secondary" id="add-file">ファイルから追加</button><input type="file" id="topic-file" accept="application/json,.json" hidden></div>
    </div>`;
}

async function addCustomTopic(json) {
  const t = validateTopic(json);
  state.customTopics = state.customTopics.filter((x) => x.id !== t.id).concat([t]);
  saveState();
  await loadTopics();
  toast(`「${t.title}」を追加しました`);
  renderTopics();
}

// ---------- 画面: 記録 ----------

function heatmap() {
  // 直近 15 週間の活動量を GitHub の草のように並べる (列 = 週、行 = 曜日)
  const weeks = 15;
  const d = new Date();
  d.setDate(d.getDate() - d.getDay() - (weeks - 1) * 7);
  const g = state.goalXp;
  let cells = '';
  for (let w = 0; w < weeks; w++) {
    for (let i = 0; i < 7; i++) {
      const key = dayKey(d);
      const x = state.log[key]?.xp ?? 0;
      const lv = d > new Date() ? -1 : x === 0 ? 0 : x < g / 2 ? 1 : x < g ? 2 : x < g * 2 ? 3 : 4;
      cells += `<i class="hm l${lv}" style="grid-column:${w + 1};grid-row:${i + 1}" title="${key}: ${x} XP"></i>`;
      d.setDate(d.getDate() + 1);
    }
  }
  return `<div class="heatmap">${cells}</div>`;
}

function renderStats() {
  setTitle('記録', '');
  const lv = levelOf(state.xp);
  const cur = xpForLevel(lv), nxt = xpForLevel(lv + 1);
  const all = { new: 0, learning: 0, mastered: 0, total: 0 };
  for (const t of topics.values()) {
    const s = topicStats(t);
    for (const k of Object.keys(all)) all[k] += s[k];
  }
  const today = todayLog();
  const rate = today.polls ? Math.round((today.correct / today.polls) * 100) : null;
  const likes = Object.entries(state.bookmarks).sort((a, b) => b[1] - a[1]).map(([k]) => {
    const f = findPost(k);
    return f ? `<li><button data-open-key="${esc(k)}">${esc(f.topic.icon || '')} ${esc(f.post.text.split('\n')[0].slice(0, 60))}</button></li>` : '';
  }).join('');
  $('#view').innerHTML = `
    <div class="stats-grid">
      <div class="stat"><div class="stat-num">🔥 ${streak()}</div><div class="stat-label">連続日数</div></div>
      <div class="stat"><div class="stat-num">Lv.${lv}</div><div class="stat-label">${state.xp} XP</div></div>
      <div class="stat"><div class="stat-num">${today.xp}</div><div class="stat-label">今日の XP / ${state.goalXp}</div></div>
    </div>
    <div class="stats-grid">
      <div class="stat"><div class="stat-num">${today.read}</div><div class="stat-label">今日読んだ</div></div>
      <div class="stat"><div class="stat-num">${today.polls}</div><div class="stat-label">今日の投票</div></div>
      <div class="stat"><div class="stat-num">${rate === null ? '-' : rate + '%'}</div><div class="stat-label">正解率</div></div>
    </div>
    <div class="section">
      <h2>次のレベルまで</h2>
      <div class="progress"><span style="width:${((state.xp - cur) / (nxt - cur)) * 100}%;background:var(--accent)"></span></div>
      <div class="progress-label">あと ${nxt - state.xp} XP</div>
    </div>
    <div class="section"><h2>活動</h2>${heatmap()}</div>
    <div class="section">
      <h2>習熟度</h2>
      ${stackBar(all)}
      <div class="progress-label">習得 ${all.mastered} · 学習中 ${all.learning} · 未読 ${all.new} / 全 ${all.total} 件</div>
      <p class="hint">読んだポストは投票で確認され、正解するほど次に出るまでの間隔が延びます。${MASTERED_DAYS} 日以上あけても正解できたら「習得」。</p>
    </div>
    <div class="section">
      <h2>いいねしたポスト</h2>
      ${likes ? `<ul class="bm-list">${likes}</ul>` : '<p>♡ を押したポストがここに集まります。</p>'}
    </div>`;
}

// ---------- 画面: 設定 ----------

function renderSettings() {
  setTitle('設定', '');
  $('#view').innerHTML = `
    <div class="section">
      <h2>1 日の目標</h2>
      <p>読むと +${XP.read}、投票に正解すると +${XP.correct}、間違えても +${XP.wrong}、章のまとめで +${XP.explain} XP。</p>
      <div class="row">${[50, 100, 200, 400].map((g) => `<button class="pill ${state.goalXp === g ? 'is-on' : ''}" data-goal="${g}">${g} XP</button>`).join('')}</div>
    </div>
    <div class="section">
      <h2>使い方</h2>
      <p>タイムラインを眺めるだけで「読んだ」ことになります。読んだポストは 30 分後以降に投票 (4 択) として戻ってきて、正解するほど出る間隔が延びます。上に引っ張ると新しいポストを読み込みます。PC ではキーボードの 1〜4 で、画面内の一番上の投票に答えられます。</p>
    </div>
    <div class="section">
      <h2>進捗の移行</h2>
      <p>進捗はこの端末にだけ保存されています。別の端末に移すときは、書き出したファイルを相手の端末で読み込んでください。読み込むと、ポストごとに進んでいるほうが残ります。</p>
      <div class="row">
        <button class="btn" id="export">書き出す</button>
        <button class="btn secondary" id="import">読み込む</button>
        <input type="file" id="import-file" accept="application/json,.json" hidden>
      </div>
    </div>
    <div class="section">
      <h2>リセット</h2>
      <p>学習の記録をすべて消します。追加したトピックは残ります。</p>
      <button class="btn danger" id="reset">進捗をリセット</button>
    </div>
    <div class="section">
      <h2>ホーム画面に追加</h2>
      <p>iPhone は Safari の共有ボタンから「ホーム画面に追加」、Android は Chrome のメニューから「アプリをインストール」を選ぶと、アプリのように全画面で開けます。X のアイコンがあった場所に置くのがおすすめ。</p>
    </div>`;
}

function exportProgress() {
  const data = { app: 'learn-feed', version: 3, exportedAt: new Date().toISOString(), state };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `learn-feed-progress-${dayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importProgress(file) {
  const data = JSON.parse(await file.text());
  if (data.app !== 'learn-feed' || !data.state) throw new Error('Learn Feed の進捗ファイルではありません');
  let s = data.state;
  if (data.version === 1) {
    // v1 の書き出しファイルも読めるようにする
    const tmp = defaultState();
    for (const [k, at] of Object.entries(s.read ?? {})) tmp.srs[k] = { iv: 0, ef: 2.5, due: at + FIRST_REVIEW, n: 0, lapses: 0, seen: at };
    s = { ...tmp, bookmarks: s.bookmarks ?? {}, customTopics: s.customTopics ?? [] };
  }
  // 端末間で進め方が違っても失わないよう、ポストごとに間隔が長い (よく覚えている) ほうを残す
  for (const [k, v] of Object.entries(s.srs ?? {})) {
    const mine = state.srs[k];
    if (!mine || v.iv > mine.iv || (v.iv === mine.iv && v.n > mine.n)) state.srs[k] = v;
  }
  state.explained = { ...s.explained, ...state.explained };
  state.bookmarks = { ...s.bookmarks, ...state.bookmarks };
  for (const [d, v] of Object.entries(s.log ?? {})) {
    const m = state.log[d];
    if (!m) { state.log[d] = v; continue; }
    for (const f of ['read', 'polls', 'correct', 'xp']) m[f] = Math.max(m[f] ?? 0, v[f] ?? 0);
  }
  state.xp = Math.max(state.xp, s.xp ?? 0);
  const ids = new Set(state.customTopics.map((t) => t.id));
  state.customTopics = state.customTopics.concat((s.customTopics ?? []).filter((t) => !ids.has(t.id)));
  saveState();
  await loadTopics();
  toast('進捗を読み込みました');
  renderSettings();
}

// ---------- スレッド ----------

function openThread(k, push = true) {
  const found = findPost(k);
  if (!found) return;
  const { topic, post } = found;
  // スレッドまで開いたものは確実に読んだことにする
  markRead(k);

  const replies = (post.thread ?? []).map((r) => `
    <div class="reply"><div class="reply-line"></div><div class="reply-text">${rich(r)}</div></div>`).join('');
  const sources = (post.sources ?? [])
    .map((s) => ({ ...s, href: safeUrl(s.url) }))
    .filter((s) => s.href)
    .map((s) => `<li><a href="${esc(s.href)}" target="_blank" rel="noopener noreferrer">${esc(s.title || s.href)}</a>${s.note ? `<div class="source-note">${esc(s.note)}</div>` : ''}</li>`).join('');

  // 同じトピック内の前後へ移れるようにして、スレッドだけで章を読み進められるようにする
  const i = topic.posts.indexOf(post);
  const prev = topic.posts[i - 1];
  const next = topic.posts[i + 1];
  const status = (cardStatus(k) === 'mastered' ? '<span class="badge mastered">習得</span>' : '<span class="badge learning">学習中</span>') +
    // 原稿の校正状態。まだ別の目で出典と照合していない内容だと分かるようにする
    (post.status === 'draft' ? ' <span class="badge draft" title="出典との照合がまだ書き手だけの内容です">未校正</span>' : '');

  $('#thread-body').innerHTML = `
    <div class="post" data-key="${esc(k)}">
      ${avatar(topic)}
      <div class="post-main">
        ${head(topic, post)}
        <div class="post-text">${rich(post.text)}</div>
        <div class="post-actions">${status}<span class="spacer"></span>${likeBtn(k)}</div>
      </div>
    </div>` + replies +
    (sources ? `<div class="sources"><h2>出典</h2><ul>${sources}</ul></div>` : '') +
    `<div class="thread-nav">
      <button class="btn secondary" ${prev ? `data-goto="${esc(keyOf(topic.id, prev.id))}"` : 'disabled'}>← 前へ</button>
      <button class="btn" ${next ? `data-goto="${esc(keyOf(topic.id, next.id))}"` : 'disabled'}>次へ →</button>
    </div>`;
  const th = $('#thread');
  th.hidden = false;
  th.scrollTop = 0;
  if (push) history.pushState({ thread: k }, '', `#t=${encodeURIComponent(k)}`);
  else history.replaceState({ thread: k }, '', `#t=${encodeURIComponent(k)}`);
}

function closeThread() {
  $('#thread').hidden = true;
}

// ---------- ルーティング ----------

let currentTab = 'feed';

function setTitle(title, acts) {
  $('#view-title').textContent = title;
  $('#topbar-actions').innerHTML = acts;
}

function render() {
  for (const b of document.querySelectorAll('.tab')) b.classList.toggle('is-active', b.dataset.tab === currentTab);
  hideNewPill();
  ({ feed: renderFeed, topics: renderTopics, stats: renderStats, settings: renderSettings })[currentTab]();
}

function go(tab) {
  currentTab = tab;
  window.scrollTo(0, 0);
  render();
}

// ---------- イベント ----------

document.addEventListener('click', async (ev) => {
  const t = ev.target.closest('button, [data-open], summary, a');
  if (!t) return;

  if (t.dataset.tab) {
    // 同じタブをもう一度押したら、先頭へ戻って更新する (X の慣習)
    if (t.dataset.tab === currentTab) {
      if (currentTab === 'feed' && window.scrollY < 50) return refreshFeed();
      return window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return go(t.dataset.tab);
  }
  if (t.dataset.tabJump) return go(t.dataset.tabJump);
  if (t.hasAttribute('data-mode-toggle')) { state.mode = state.mode === 'order' ? 'shuffle' : 'order'; saveState(); return renderFeed(); }
  if (t.dataset.goal) { state.goalXp = Number(t.dataset.goal); saveState(); return renderSettings(); }
  if (t.hasAttribute('data-clear-filter')) { filter = null; return renderFeed(); }
  if (t.dataset.filterTopic) {
    filter = { topicId: t.dataset.filterTopic, chapterId: t.dataset.filterChapter };
    return go('feed');
  }
  if (t.dataset.goto) return openThread(t.dataset.goto, false);
  if (t.dataset.openKey) return openThread(t.dataset.openKey);
  if (t.dataset.removeTopic) {
    if (!confirm('このトピックを端末から削除しますか？')) return;
    state.customTopics = state.customTopics.filter((x) => x.id !== t.dataset.removeTopic);
    saveState(); await loadTopics(); return renderTopics();
  }

  const card = t.closest('.card, .thread .post');
  if (card) {
    const k = card.dataset.key;
    if (t.dataset.choice !== undefined) return pollAnswer(card, t);
    if (t.hasAttribute('data-reveal')) {
      // 選択肢のない問題: 答えを見せてから自己申告してもらう
      const quiz = findPost(k).post.quiz[Number(card.dataset.q)];
      t.outerHTML = `<div class="poll-explain">${rich(quiz.a)}</div><div class="row"><button class="judge yes" data-self="1">合ってた</button><button class="judge no" data-self="0">違った</button></div>`;
      return;
    }
    if (t.dataset.self !== undefined) {
      const quiz = findPost(k).post.quiz[Number(card.dataset.q)];
      card.classList.add('answered');
      t.parentElement.remove();
      card.querySelector('.poll-explain')?.remove();
      return finishPoll(card, k, quiz, t.dataset.self === '1', card.querySelector('.quiz-q'));
    }
    if (t.hasAttribute('data-like')) {
      if (state.bookmarks[k]) delete state.bookmarks[k]; else state.bookmarks[k] = Date.now();
      saveState();
      const on = !!state.bookmarks[k];
      t.classList.toggle('is-on', on);
      t.textContent = on ? '♥' : '♡';
      if (on) { haptic(); t.classList.add('pop'); setTimeout(() => t.classList.remove('pop'), 300); }
      return;
    }
    if (t.hasAttribute('data-share')) {
      const url = `${location.origin}${location.pathname}#t=${encodeURIComponent(k)}`;
      const text = findPost(k)?.post.text.slice(0, 100) ?? '';
      if (navigator.share) navigator.share({ title: 'Learn Feed', text, url }).catch(() => {});
      else { await navigator.clipboard?.writeText(url); toast('リンクをコピーしました'); }
      return;
    }
    if (t.hasAttribute('data-explain-open')) {
      card.querySelector('.explain-points').hidden = false;
      t.remove();
      return;
    }
    if (t.dataset.point !== undefined) { t.classList.toggle('is-on'); if (t.classList.contains('is-on')) haptic(8); return; }
    if (t.hasAttribute('data-explain-write')) { card.querySelector('.explain-write').hidden = false; t.remove(); return; }
    if (t.hasAttribute('data-explain-claude')) {
      const [tid, cid] = k.split('/');
      const c = chapterOf(topics.get(tid), cid);
      const ans = card.querySelector('.explain-input').value;
      const prompt = `認証・認可を学んでいます。次の問いに対する私の説明を、専門家の目で採点してください。誤り、抜けている要点、より正確な言い方を指摘してください。\n\n# 問い\n${c.explain.q}\n\n# 良い説明に含まれるべき要点\n${c.explain.points.map((p) => `- ${p}`).join('\n')}\n\n# 私の説明\n${ans || '(未記入)'}`;
      try { await navigator.clipboard.writeText(prompt); toast('コピーしました。Claude に貼り付けてください'); } catch { toast('コピーできませんでした'); }
      return;
    }
    if (t.hasAttribute('data-explain-done')) {
      const pts = [...card.querySelectorAll('[data-point]')];
      const score = pts.filter((b) => b.classList.contains('is-on')).length;
      state.explained[k] = { at: Date.now(), score: `${score}/${pts.length}` };
      award(XP.explain);
      saveState();
      const r = t.getBoundingClientRect();
      floatText(`+${XP.explain} XP`, r.left + r.width / 2, r.top, 'var(--accent)');
      haptic();
      card.querySelector('.explain-points').innerHTML = `<div class="poll-verdict ${score === pts.length ? 'ok' : 'ng'}">${score === pts.length ? '完璧 🧠' : `${score}/${pts.length}。抜けた要点は章を読み直すと定着します`}</div>`;
      return;
    }
    if (t.hasAttribute('data-open') && !$('#thread').contains(card)) return openThread(k);
  }

  if (t.id === 'thread-back') return history.back();
  if (t.id === 'add-url') {
    const url = safeUrl($('#topic-url').value.trim());
    if (!url) return toast('URL を入力してください');
    try { await addCustomTopic(await (await fetch(url)).json()); } catch (e) { toast(`追加できませんでした: ${e.message}`); }
    return;
  }
  if (t.id === 'add-file') return $('#topic-file').click();
  if (t.id === 'export') return exportProgress();
  if (t.id === 'import') return $('#import-file').click();
  if (t.id === 'reset') {
    if (!confirm('学習の記録をすべて消しますか？')) return;
    state = { ...defaultState(), customTopics: state.customTopics, disabled: state.disabled, goalXp: state.goalXp };
    saveState();
    toast('リセットしました'); return renderSettings();
  }
});

document.addEventListener('change', async (ev) => {
  const t = ev.target;
  if (t.dataset.enable) {
    if (t.checked) delete state.disabled[t.dataset.enable]; else state.disabled[t.dataset.enable] = true;
    return saveState();
  }
  if (t.id === 'topic-file' && t.files[0]) {
    try { await addCustomTopic(JSON.parse(await t.files[0].text())); } catch (e) { toast(`追加できませんでした: ${e.message}`); }
    t.value = '';
  }
  if (t.id === 'import-file' && t.files[0]) {
    try { await importProgress(t.files[0]); } catch (e) { toast(`読み込めませんでした: ${e.message}`); }
    t.value = '';
  }
});

// PC 向け: 画面内で一番上にある未回答の投票に 1〜4 キーで答える
document.addEventListener('keydown', (ev) => {
  if (currentTab !== 'feed' || !$('#thread').hidden || ev.target.closest('textarea, input')) return;
  if (!/^[1-4]$/.test(ev.key)) return;
  const card = [...document.querySelectorAll('#feed-list .card[data-type="review"]:not(.answered)')]
    .find((c) => c.getBoundingClientRect().bottom > 80 && c.getBoundingClientRect().top < window.innerHeight);
  const btn = card?.querySelectorAll('.poll-opt[data-choice]')[Number(ev.key) - 1];
  if (btn) pollAnswer(card, btn);
});

window.addEventListener('popstate', (ev) => {
  if (ev.state?.thread) openThread(ev.state.thread, false);
  else closeThread();
});

// ---------- 起動 ----------

async function main() {
  await loadTopics();
  setupPullToRefresh();
  render();
  // 共有リンク (#t=topic/post) から開かれたときはそのスレッドを表示する
  const m = location.hash.match(/^#t=(.+)$/);
  if (m) {
    const k = decodeURIComponent(m[1]);
    history.replaceState(null, '', location.pathname);
    if (findPost(k)) openThread(k);
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

main();
