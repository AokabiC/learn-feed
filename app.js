// Learn Feed: SNS のタイムライン風に、スワイプで判定しながら学ぶ静的 PWA
// 進捗はサーバーに送らず、端末の localStorage にだけ保存する

const STORE_KEY = 'learn-feed:v2';
const OLD_STORE_KEY = 'learn-feed:v1';
const BATCH = 12;
const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;
// 「知らなかった」「忘れてた」カードを同じセッション内でもう一度出すまでの時間
const RELEARN_DELAY = 3 * MIN;
// この間隔 (日) を超えて覚えていたら「習得」とみなす
const MASTERED_DAYS = 21;
// 新しいカードを何枚出すごとに復習を 1 枚混ぜるか
const REVIEW_EVERY = 3;

const XP = { known: 5, unknown: 3, remembered: 10, forgot: 4, explain: 30 };
const LEVEL_NAMES = ['入口', 'L1 前提知識', 'L2 プロトコル', 'L3 攻撃と防御', 'L4 設計', 'L5 最前線'];

// ---------- 状態 ----------

const defaultState = () => ({
  srs: {},           // "topicId/postId" -> { iv: 間隔(日), ef: 易しさ, due: 次に出す時刻, n: 正解回数, lapses: 忘れた回数, seen: 初見の時刻 }
  explained: {},     // "topicId/chapterId" -> { at, answer, score }
  bookmarks: {},     // "topicId/postId" -> 保存した時刻
  disabled: {},      // topicId -> true (フィードに流さない)
  customTopics: [],  // 端末から追加したトピック (JSON そのもの)
  log: {},           // "YYYY-MM-DD" (端末のローカル日付) -> { n: 判定数, xp }
  xp: 0,
  goal: 20,          // 1 日の目標 (判定するカード枚数)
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

// v1 (既読フラグだけの形式) からの移行。既読は「知ってた」と同じ扱いにする
function migrateV1() {
  const s = defaultState();
  const raw = localStorage.getItem(OLD_STORE_KEY);
  if (!raw) return s;
  const old = JSON.parse(raw);
  for (const [k, at] of Object.entries(old.read ?? {})) s.srs[k] = { iv: 4, ef: 2.5, due: at + 4 * DAY, n: 1, lapses: 0, seen: at };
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

const todayKey = () => new Date().toLocaleDateString('sv');
const todayLog = () => (state.log[todayKey()] ??= { n: 0, xp: 0 });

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
  return topic.chapters?.find((c) => c.id === chapterId);
}

// カードの習熟度: new (未判定) / learning (学習中) / mastered (習得)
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

function dueReviews(now = Date.now()) {
  const out = [];
  for (const [k, s] of Object.entries(state.srs)) {
    if (s.due > now) continue;
    const f = findPost(k);
    if (f && !state.disabled[f.topic.id]) out.push(k);
  }
  return out.sort((a, b) => state.srs[a].due - state.srs[b].due);
}

// ---------- 間隔反復 (SM-2 を簡略化したもの) ----------

function judge(k, kind) {
  const now = Date.now();
  const prev = state.srs[k];
  const s = prev ? { ...prev } : { iv: 0, ef: 2.5, due: now, n: 0, lapses: 0, seen: now };
  if (kind === 'known') {
    // 初見で知っていたものは、最初の復習を数日後にして手間を減らす
    Object.assign(s, { iv: 4, n: 1, due: now + 4 * DAY });
  } else if (kind === 'remembered') {
    s.iv = s.iv === 0 ? 1 : Math.max(s.iv + 1, Math.round(s.iv * s.ef));
    s.ef = Math.min(3.0, s.ef + 0.05);
    s.n += 1;
    s.due = now + s.iv * DAY;
  } else {
    // unknown (初見で知らなかった) と forgot (忘れてた) は、同じセッションのうちに問題として出し直す
    if (kind === 'forgot') { s.lapses += 1; s.ef = Math.max(1.3, s.ef - 0.2); }
    s.iv = 0;
    s.due = now + RELEARN_DELAY;
  }
  state.srs[k] = s;
  const gained = XP[kind];
  award(gained);
  saveState();
  return { prev, gained };
}

// ---------- ゲーム要素 ----------

let combo = 0;
let comboTimer = null;

function award(xp, countsForGoal = true) {
  const log = todayLog();
  const before = log.n;
  if (countsForGoal) log.n += 1;
  log.xp += xp;
  state.xp += xp;
  combo += 1;
  clearTimeout(comboTimer);
  // 30 秒手が止まったらコンボを切る
  comboTimer = setTimeout(() => { combo = 0; }, 30 * 1000);
  if (before < state.goal && log.n >= state.goal) setTimeout(celebrate, 350);
  updateRing();
}

function unaward(xp, countsForGoal = true) {
  const log = todayLog();
  if (countsForGoal) log.n = Math.max(0, log.n - 1);
  log.xp = Math.max(0, log.xp - xp);
  state.xp = Math.max(0, state.xp - xp);
  combo = Math.max(0, combo - 1);
  updateRing();
}

function streak() {
  // 目標を達成した日が何日続いているか。今日がまだ未達でも、昨日まで続いていれば途切れていない
  let n = 0;
  const d = new Date();
  if ((state.log[d.toLocaleDateString('sv')]?.n ?? 0) >= state.goal) n++;
  for (;;) {
    d.setDate(d.getDate() - 1);
    if ((state.log[d.toLocaleDateString('sv')]?.n ?? 0) >= state.goal) n++;
    else break;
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

function updateRing() {
  const el = $('#goal-ring');
  if (!el) return;
  const n = todayLog().n;
  el.innerHTML = `${ringSvg(n, state.goal)}<span class="ring-label">${n >= state.goal ? '🔥' : `${n}/${state.goal}`}</span>`;
  el.title = `今日 ${n} 枚 / 目標 ${state.goal} 枚`;
}

// ---------- フィードの組み立て ----------

// 絞り込み (トピック・章) はセッション内だけ保持する
let filter = null; // { topicId, chapterId? }
// 表示中の未判定カード。同じカードを二重に出さないために持つ
const onScreen = new Set();

function seededShuffle(arr, seed) {
  // 日付ごとに順番が変わり、同じ日のうちはリロードしても並びが変わらないようにする
  let s = seed;
  const rand = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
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

// 未判定のカードを、各トピックの順番は守りつつトピックを交互に混ぜて並べる
function newQueue() {
  const queues = sourceTopics().map((t) =>
    t.posts
      .filter((p) => !filter?.chapterId || p.chapter === filter.chapterId)
      .map((p) => keyOf(t.id, p.id))
      .filter((k) => !state.srs[k]),
  );
  if (state.mode === 'shuffle') {
    const today = Number(todayKey().replaceAll('-', ''));
    return seededShuffle(queues.flat(), today);
  }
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

// 章のカードを全部判定し終えたのに説明をまだ書いていない章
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

// 次に出すカードを n 枚選ぶ。判定のたびに状態が変わるので、毎回その時点の状態から選び直す
let sinceReview = 0;
function nextItems(n) {
  const items = [];
  const reviews = dueReviews().filter((k) => !onScreen.has(`r:${k}`) && (!filter || k.startsWith(filter.topicId + '/')));
  const fresh = newQueue().filter((k) => !onScreen.has(`n:${k}`));
  const explains = pendingExplains().filter((k) => !onScreen.has(`e:${k}`));
  while (items.length < n && (reviews.length || fresh.length || explains.length)) {
    if (explains.length) { items.push({ type: 'explain', key: explains.shift() }); continue; }
    const wantReview = reviews.length && (sinceReview >= REVIEW_EVERY || !fresh.length);
    if (wantReview) { items.push({ type: 'review', key: reviews.shift() }); sinceReview = 0; }
    else if (fresh.length) { items.push({ type: 'new', key: fresh.shift() }); sinceReview++; }
  }
  return items;
}

// ---------- 描画ヘルパー ----------

const $ = (sel, root = document) => root.querySelector(sel);

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// 投稿本文の簡易記法: **太字** と `コード` だけ。HTML はすべてエスケープする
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

function starBtn(k) {
  const on = !!state.bookmarks[k];
  return `<button class="act star ${on ? 'is-on' : ''}" data-toggle-star aria-label="保存">${on ? '★' : '☆'}</button>`;
}

// 新しいカード: 本文を読んで「知ってた / 知らなかった」をスワイプで答える
function newCard(topic, post) {
  const k = keyOf(topic.id, post.id);
  const replies = post.thread?.length ?? 0;
  return `
  <article class="card" data-type="new" data-key="${esc(k)}">
    <div class="swipe-bg"><span class="lbl-left">知らなかった 🤔</span><span class="lbl-right">✓ 知ってた</span></div>
    <div class="post">
      ${avatar(topic)}
      <div class="post-main">
        ${head(topic, post)}
        <div class="post-text" data-open>${rich(post.text)}</div>
        <div class="post-actions">
          <button class="act" data-open aria-label="スレッドを開く">💬 ${replies || ''}</button>
          ${starBtn(k)}
          <span class="spacer"></span>
          <button class="judge no" data-judge="unknown">知らなかった</button>
          <button class="judge yes" data-judge="known">知ってた</button>
        </div>
      </div>
    </div>
  </article>`;
}

// 復習カード: 問題を見て思い出してから答えを開き、「覚えてた / 忘れてた」で答える
function reviewCard(topic, post) {
  const k = keyOf(topic.id, post.id);
  const s = state.srs[k];
  // 同じ投稿に問題が複数あるときは、復習の回数ごとに順番に出す
  const quiz = post.quiz?.length ? post.quiz[(s.n + s.lapses) % post.quiz.length] : null;
  const q = quiz ? quiz.q : 'この内容を思い出せる？';
  const a = quiz ? rich(quiz.a) : rich(post.text);
  return `
  <article class="card" data-type="review" data-key="${esc(k)}">
    <div class="swipe-bg"><span class="lbl-left">忘れてた 😵</span><span class="lbl-right">✓ 覚えてた</span></div>
    <div class="post">
      ${avatar(topic)}
      <div class="post-main">
        ${head(topic, post, { cls: 'review', text: '🔁 復習' })}
        <div class="quiz-q">${rich(q)}</div>
        <button class="reveal" data-reveal>タップして答えを見る</button>
        <div class="quiz-a" hidden>${a}</div>
        <div class="post-actions">
          <button class="act" data-open aria-label="元の投稿を開く">💬</button>
          ${starBtn(k)}
          <span class="spacer"></span>
          <button class="judge no" data-judge="forgot">忘れてた</button>
          <button class="judge yes" data-judge="remembered">覚えてた</button>
        </div>
      </div>
    </div>
  </article>`;
}

// 章のまとめカード: 自分の言葉で説明を書き、要点のチェックリストで自己採点する
function explainCard(topic, chapter) {
  const k = keyOf(topic.id, chapter.id);
  return `
  <article class="card explain" data-type="explain" data-key="${esc(k)}">
    <div class="post">
      ${avatar(topic)}
      <div class="post-main">
        ${head(topic, null, { cls: 'explain', text: '✍️ 章のまとめ' })}
        <div class="explain-ch">${esc(chapter.title)}</div>
        <div class="quiz-q">${rich(chapter.explain.q)}</div>
        <textarea class="explain-input" rows="4" placeholder="自分の言葉で書いてみる (箇条書きでも OK)"></textarea>
        <div class="row"><button class="btn" data-explain-check>書けた → 要点と照らす</button><button class="btn secondary" data-explain-skip>あとで</button></div>
        <div class="explain-points" hidden>
          <p class="hint">含められた要点にチェック</p>
          ${chapter.explain.points.map((p, i) => `<label class="point"><input type="checkbox" data-point="${i}"> <span>${rich(p)}</span></label>`).join('')}
          <div class="row">
            <button class="btn" data-explain-done>完了</button>
            <button class="btn secondary" data-explain-claude>Claude に採点してもらう</button>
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
    onScreen.add(`e:${item.key}`);
    return explainCard(t, c);
  }
  const f = findPost(item.key);
  if (!f) return '';
  onScreen.add(`${item.type === 'new' ? 'n' : 'r'}:${item.key}`);
  return item.type === 'new' ? newCard(f.topic, f.post) : reviewCard(f.topic, f.post);
}

function toast(msg, action) {
  const el = $('#toast');
  el.innerHTML = esc(msg) + (action ? ` <button class="toast-btn">${esc(action.label)}</button>` : '');
  el.hidden = false;
  if (action) el.querySelector('.toast-btn').onclick = () => { el.hidden = true; action.run(); };
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.hidden = true; }, action ? 4000 : 2400);
}

// ---------- スワイプ ----------

// カードを横にドラッグして判定する。縦方向の動きはスクロールに任せる
function setupSwipe(root) {
  let card = null, sx = 0, sy = 0, dx = 0, locked = null, pid = null;

  root.addEventListener('pointerdown', (e) => {
    const c = e.target.closest('.card');
    if (!c || c.dataset.type === 'explain' || e.target.closest('button, textarea, a, input')) return;
    card = c; sx = e.clientX; sy = e.clientY; dx = 0; locked = null; pid = e.pointerId;
  });

  root.addEventListener('pointermove', (e) => {
    if (!card || e.pointerId !== pid) return;
    const mx = e.clientX - sx, my = e.clientY - sy;
    if (!locked) {
      if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
      locked = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
      if (locked === 'x') { card.setPointerCapture(pid); card.classList.add('dragging'); }
    }
    if (locked !== 'x') return;
    dx = mx;
    const post = card.querySelector('.post');
    post.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`;
    const th = card.offsetWidth * 0.28;
    card.classList.toggle('go-right', dx > th);
    card.classList.toggle('go-left', dx < -th);
    card.style.setProperty('--p', Math.min(1, Math.abs(dx) / th));
    card.dataset.dir = dx > 0 ? 'right' : 'left';
  });

  const end = (e) => {
    if (!card || e.pointerId !== pid) return;
    const c = card; card = null;
    if (locked !== 'x') return;
    c.classList.remove('dragging');
    const th = c.offsetWidth * 0.28;
    const post = c.querySelector('.post');
    if (Math.abs(dx) > th) {
      // 復習カードは答えを見ていなくても判定できる (思い出せた / 思い出せなかった、の自己申告)
      const positive = dx > 0;
      const kind = c.dataset.type === 'new' ? (positive ? 'known' : 'unknown') : (positive ? 'remembered' : 'forgot');
      commitJudge(c, kind, e.clientX, e.clientY);
    } else {
      post.style.transform = '';
      c.classList.remove('go-left', 'go-right');
      c.style.setProperty('--p', 0);
    }
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  // クリックで誤ってスレッドが開かないよう、横ドラッグ直後のクリックは捨てる
  root.addEventListener('click', (e) => { if (locked === 'x') { e.stopPropagation(); e.preventDefault(); locked = null; } }, true);
}

function commitJudge(cardEl, kind, x, y) {
  const k = cardEl.dataset.key;
  const type = cardEl.dataset.type;
  const { prev, gained } = judge(k, kind);
  haptic();
  const positive = kind === 'known' || kind === 'remembered';
  const rect = cardEl.getBoundingClientRect();
  floatText(`+${gained} XP${combo >= 3 ? `  ×${combo}` : ''}`, x ?? rect.left + rect.width / 2, y ?? rect.top + 30, positive ? 'var(--read)' : 'var(--warn)');

  // カードを飛ばしてから高さを畳む
  const post = cardEl.querySelector('.post');
  cardEl.classList.add('leaving');
  post.style.transform = `translateX(${positive ? 120 : -120}%) rotate(${positive ? 8 : -8}deg)`;
  setTimeout(() => {
    cardEl.style.height = `${cardEl.offsetHeight}px`;
    requestAnimationFrame(() => cardEl.classList.add('collapsed'));
  }, 180);
  const holder = cardEl;
  const removeTimer = setTimeout(() => {
    holder.remove();
    onScreen.delete(`${type === 'new' ? 'n' : 'r'}:${k}`);
    fillFeed();
  }, 4200);

  toast(positive ? (type === 'new' ? '知ってた ✓' : '覚えてた ✓') : 'もうすぐ問題で出ます 🔁', {
    label: '取り消す',
    run: () => {
      clearTimeout(removeTimer);
      if (prev) state.srs[k] = prev; else delete state.srs[k];
      unaward(gained);
      saveState();
      holder.classList.remove('leaving', 'collapsed', 'go-left', 'go-right');
      holder.style.height = '';
      post.style.transform = '';
    },
  });
  // 残りが少なくなったら次のカードを足す
  if ($('#feed-list') && $('#feed-list').querySelectorAll('.card:not(.leaving)').length < 4) fillFeed();
}

// ---------- 画面: ホーム ----------

let moreObserver = null;

function renderFeed() {
  const st = streak();
  setTitle('ホーム', `
    <button class="pill" data-mode-toggle title="出す順番">${state.mode === 'order' ? '📚 順番' : '🔀 シャッフル'}</button>
    <span class="streak" title="目標を達成した連続日数">🔥 ${st}</span>
    <button class="goal-ring" id="goal-ring" data-tab-jump="stats"></button>`);
  updateRing();

  onScreen.clear();
  sinceReview = 0;
  const view = $('#view');
  let bar = '';
  if (filter) {
    const t = topics.get(filter.topicId);
    const label = t ? t.title + (filter.chapterId ? ' / ' + (chapterOf(t, filter.chapterId)?.title ?? '') : '') : '';
    bar = `<div class="filterbar">絞り込み中 <span class="chip">${esc(label)} <button data-clear-filter aria-label="解除">✕</button></span></div>`;
  }
  const due = dueReviews().length;
  const hint = `<div class="feedhint">→ 右スワイプで「知ってた」、← 左で「知らなかった」${due ? ` · 復習 ${due} 枚` : ''}</div>`;
  view.innerHTML = bar + hint + `<div id="feed-list"></div><div class="sentinel" id="sentinel"></div><div id="feed-end"></div>`;
  fillFeed();

  moreObserver?.disconnect();
  moreObserver = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) fillFeed(); }, { rootMargin: '600px' });
  moreObserver.observe($('#sentinel'));
}

function fillFeed() {
  const list = $('#feed-list');
  if (!list) return;
  const items = nextItems(BATCH - list.querySelectorAll('.card:not(.leaving)').length);
  if (items.length) list.insertAdjacentHTML('beforeend', items.map(renderItem).join(''));
  const end = $('#feed-end');
  if (list.querySelectorAll('.card:not(.leaving)').length === 0) {
    const next = Object.values(state.srs).filter((s) => s.due > Date.now()).sort((a, b) => a.due - b.due)[0];
    const when = next ? (next.due - Date.now() < 60 * MIN ? `${Math.ceil((next.due - Date.now()) / MIN)} 分後` : new Date(next.due).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' })) : null;
    end.innerHTML = `<div class="empty"><strong>今はここまで 🎉</strong>${when ? `次の復習は ${esc(when)} に出ます。` : ''}<br>トピック画面で別のトピックをオンにすると続けられます。</div>`;
  } else end.innerHTML = '';
}

// ---------- 画面: トピック ----------

function stackBar(st) {
  const w = (n) => (st.total ? (n / st.total) * 100 : 0);
  return `<div class="progress stack"><span class="m" style="width:${w(st.mastered)}%"></span><span class="l" style="width:${w(st.learning)}%"></span></div>`;
}

function renderTopics() {
  setTitle('トピック', '');
  let html = '';
  let lastLevel = null;
  for (const t of topics.values()) {
    const lv = t.level ?? null;
    if (lv !== lastLevel) {
      html += `<div class="level-head">${esc(lv === null ? 'その他' : (LEVEL_NAMES[lv] ?? `L${lv}`))}</div>`;
      lastLevel = lv;
    }
    const st = topicStats(t);
    const chapters = (t.chapters ?? []).map((c) => {
      const cs = topicStats(t, c.id);
      const ex = c.explain ? (state.explained[keyOf(t.id, c.id)] ? ' ✍️' : '') : '';
      return `<li><button data-filter-topic="${esc(t.id)}" data-filter-chapter="${esc(c.id)}">${esc(c.title)}${ex}</button><span class="count">${cs.mastered + cs.learning}/${cs.total}</span></li>`;
    }).join('');
    html += `
    <div class="topic">
      <div class="topic-head">
        ${avatar(t)}
        <button class="topic-title" data-filter-topic="${esc(t.id)}">${esc(t.title)}</button>
        <label class="switch" aria-label="フィードに流す"><input type="checkbox" data-enable="${esc(t.id)}" ${state.disabled[t.id] ? '' : 'checked'}><span></span></label>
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
  let cells = '';
  for (let w = 0; w < weeks; w++) {
    for (let i = 0; i < 7; i++) {
      const key = d.toLocaleDateString('sv');
      const n = state.log[key]?.n ?? 0;
      const future = d > new Date();
      const lv = future ? -1 : n === 0 ? 0 : n < state.goal / 2 ? 1 : n < state.goal ? 2 : n < state.goal * 2 ? 3 : 4;
      cells += `<i class="hm l${lv}" style="grid-column:${w + 1};grid-row:${i + 1}" title="${key}: ${n} 枚"></i>`;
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
  const due = dueReviews().length;
  const bms = Object.entries(state.bookmarks).sort((a, b) => b[1] - a[1]).map(([k]) => {
    const f = findPost(k);
    return f ? `<li><button data-open-key="${esc(k)}">${esc(f.topic.icon || '')} ${esc(f.post.text.split('\n')[0].slice(0, 60))}</button></li>` : '';
  }).join('');
  $('#view').innerHTML = `
    <div class="stats-grid">
      <div class="stat"><div class="stat-num">🔥 ${streak()}</div><div class="stat-label">連続日数</div></div>
      <div class="stat"><div class="stat-num">Lv.${lv}</div><div class="stat-label">${state.xp} XP</div></div>
      <div class="stat"><div class="stat-num">${todayLog().n}/${state.goal}</div><div class="stat-label">今日</div></div>
    </div>
    <div class="section">
      <h2>次のレベルまで</h2>
      <div class="progress"><span style="width:${((state.xp - cur) / (nxt - cur)) * 100}%;background:var(--accent)"></span></div>
      <div class="progress-label">あと ${nxt - state.xp} XP</div>
    </div>
    <div class="section">
      <h2>活動</h2>
      ${heatmap()}
    </div>
    <div class="section">
      <h2>習熟度</h2>
      ${stackBar(all)}
      <div class="progress-label">習得 ${all.mastered} · 学習中 ${all.learning} · 未読 ${all.new} / 全 ${all.total} 枚${due ? ` · 復習待ち ${due} 枚` : ''}</div>
      <p class="hint">「習得」は ${MASTERED_DAYS} 日以上の間隔をあけても覚えていたカード。</p>
    </div>
    <div class="section">
      <h2>保存した投稿</h2>
      ${bms ? `<ul class="bm-list">${bms}</ul>` : '<p>☆ を押した投稿がここに集まります。</p>'}
    </div>`;
}

// ---------- 画面: 設定 ----------

function renderSettings() {
  setTitle('設定', '');
  $('#view').innerHTML = `
    <div class="section">
      <h2>1 日の目標</h2>
      <div class="row">${[10, 20, 40, 80].map((g) => `<button class="pill ${state.goal === g ? 'is-on' : ''}" data-goal="${g}">${g} 枚</button>`).join('')}</div>
    </div>
    <div class="section">
      <h2>操作</h2>
      <p>カードを右にスワイプで「知ってた / 覚えてた」、左で「知らなかった / 忘れてた」。PC ではキーボードの → と ← で一番上のカードを判定し、Space で答えを開けます。「知らなかった」カードは数分後に問題として戻ってきて、覚えるほど出る間隔が延びます。</p>
    </div>
    <div class="section">
      <h2>進捗の移行</h2>
      <p>進捗はこの端末にだけ保存されています。別の端末に移すときは、書き出したファイルを相手の端末で読み込んでください。読み込むと、カードごとに進んでいるほうが残ります。</p>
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
      <p>iPhone は Safari の共有ボタンから「ホーム画面に追加」、Android は Chrome のメニューから「アプリをインストール」を選ぶと、アプリのように全画面で開けます。一度開いた内容はオフラインでも読めます。</p>
    </div>`;
}

function exportProgress() {
  const data = { app: 'learn-feed', version: 2, exportedAt: new Date().toISOString(), state };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `learn-feed-progress-${todayKey()}.json`;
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
    for (const [k, at] of Object.entries(s.read ?? {})) tmp.srs[k] = { iv: 4, ef: 2.5, due: at + 4 * DAY, n: 1, lapses: 0, seen: at };
    s = { ...tmp, bookmarks: s.bookmarks ?? {}, customTopics: s.customTopics ?? [] };
  }
  // 端末間で進め方が違っても失わないよう、カードごとに間隔が長い (よく覚えている) ほうを残す
  for (const [k, v] of Object.entries(s.srs ?? {})) {
    const mine = state.srs[k];
    if (!mine || v.iv > mine.iv || (v.iv === mine.iv && v.n > mine.n)) state.srs[k] = v;
  }
  state.explained = { ...s.explained, ...state.explained };
  state.bookmarks = { ...s.bookmarks, ...state.bookmarks };
  for (const [d, v] of Object.entries(s.log ?? {})) {
    const m = state.log[d];
    state.log[d] = m ? { n: Math.max(m.n, v.n), xp: Math.max(m.xp, v.xp) } : v;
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

  const replies = (post.thread ?? []).map((r) => `
    <div class="reply"><div class="reply-line"></div><div class="reply-text">${rich(r)}</div></div>`).join('');
  const sources = (post.sources ?? [])
    .map((s) => ({ ...s, href: safeUrl(s.url) }))
    .filter((s) => s.href)
    .map((s) => `<li><a href="${esc(s.href)}" target="_blank" rel="noopener noreferrer">${esc(s.title || s.href)}</a></li>`).join('');
  const quiz = (post.quiz ?? []).map((q) => `
    <details class="thread-quiz"><summary>${rich(q.q)}</summary><div>${rich(q.a)}</div></details>`).join('');

  // 同じトピック内の前後へ移れるようにして、スレッドだけで章を読み進められるようにする
  const i = topic.posts.indexOf(post);
  const prev = topic.posts[i - 1];
  const next = topic.posts[i + 1];
  const st = state.srs[k];
  const status = !st ? '' : cardStatus(k) === 'mastered' ? '<span class="badge mastered">習得</span>' : '<span class="badge learning">学習中</span>';

  $('#thread-body').innerHTML = `
    <div class="post" data-key="${esc(k)}">
      ${avatar(topic)}
      <div class="post-main">
        ${head(topic, post)}
        <div class="post-text">${rich(post.text)}</div>
        <div class="post-actions">${status}<span class="spacer"></span>${starBtn(k)}</div>
      </div>
    </div>` + replies +
    (sources ? `<div class="sources"><h2>出典</h2><ul>${sources}</ul></div>` : '') +
    (quiz ? `<div class="sources"><h2>確認問題</h2>${quiz}</div>` : '') +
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

function setTitle(title, actions) {
  $('#view-title').textContent = title;
  $('#topbar-actions').innerHTML = actions;
}

function render() {
  for (const b of document.querySelectorAll('.tab')) b.classList.toggle('is-active', b.dataset.tab === currentTab);
  ({ feed: renderFeed, topics: renderTopics, stats: renderStats, settings: renderSettings })[currentTab]();
}

function go(tab) {
  currentTab = tab;
  window.scrollTo(0, 0);
  render();
}

// ---------- イベント ----------

function revealAnswer(card) {
  const a = card.querySelector('.quiz-a');
  if (!a || !a.hidden) return;
  a.hidden = false;
  card.querySelector('[data-reveal]')?.remove();
}

document.addEventListener('click', async (ev) => {
  const t = ev.target.closest('button, [data-open], summary, a');
  if (!t) return;

  if (t.dataset.tab) {
    // 同じタブをもう一度押したら先頭へ戻る (SNS アプリの慣習)
    if (t.dataset.tab === currentTab) { window.scrollTo({ top: 0, behavior: 'smooth' }); if (currentTab === 'feed') renderFeed(); return; }
    return go(t.dataset.tab);
  }
  if (t.dataset.tabJump) return go(t.dataset.tabJump);
  if (t.hasAttribute('data-mode-toggle')) { state.mode = state.mode === 'order' ? 'shuffle' : 'order'; saveState(); return renderFeed(); }
  if (t.dataset.goal) { state.goal = Number(t.dataset.goal); saveState(); return renderSettings(); }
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
    if (t.dataset.judge) {
      const r = t.getBoundingClientRect();
      return commitJudge(card, t.dataset.judge, r.left + r.width / 2, r.top);
    }
    if (t.hasAttribute('data-reveal')) return revealAnswer(card);
    if (t.hasAttribute('data-toggle-star')) {
      if (state.bookmarks[k]) delete state.bookmarks[k]; else state.bookmarks[k] = Date.now();
      saveState();
      const on = !!state.bookmarks[k];
      t.classList.toggle('is-on', on);
      t.textContent = on ? '★' : '☆';
      if (on) haptic();
      return;
    }
    if (t.hasAttribute('data-explain-check')) {
      card.querySelector('.explain-points').hidden = false;
      t.parentElement.hidden = true;
      return;
    }
    if (t.hasAttribute('data-explain-skip')) {
      card.classList.add('collapsed');
      return setTimeout(() => card.remove(), 300);
    }
    if (t.hasAttribute('data-explain-claude')) {
      const [tid, cid] = k.split('/');
      const c = chapterOf(topics.get(tid), cid);
      const answer = card.querySelector('.explain-input').value;
      const prompt = `認証・認可を学んでいます。次の問いに対する私の説明を、専門家の目で採点してください。誤り、抜けている要点、より正確な言い方を指摘してください。\n\n# 問い\n${c.explain.q}\n\n# 良い説明に含まれるべき要点\n${c.explain.points.map((p) => `- ${p}`).join('\n')}\n\n# 私の説明\n${answer || '(未記入)'}`;
      try { await navigator.clipboard.writeText(prompt); toast('採点用のプロンプトをコピーしました。Claude に貼り付けてください'); } catch { toast('コピーできませんでした'); }
      return;
    }
    if (t.hasAttribute('data-explain-done')) {
      const boxes = [...card.querySelectorAll('[data-point]')];
      const score = boxes.filter((b) => b.checked).length;
      state.explained[k] = { at: Date.now(), answer: card.querySelector('.explain-input').value, score: `${score}/${boxes.length}` };
      award(XP.explain, false);
      saveState();
      const r = t.getBoundingClientRect();
      floatText(`+${XP.explain} XP`, r.left + r.width / 2, r.top, 'var(--accent)');
      haptic();
      toast(score === boxes.length ? '完璧！ ✍️' : `${score}/${boxes.length} 点。抜けた要点はスレッドで読み直そう`);
      card.style.height = `${card.offsetHeight}px`;
      requestAnimationFrame(() => card.classList.add('collapsed'));
      return setTimeout(() => { card.remove(); onScreen.delete(`e:${k}`); fillFeed(); }, 350);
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
    state = { ...defaultState(), customTopics: state.customTopics, disabled: state.disabled, goal: state.goal };
    saveState();
    toast('リセットしました'); return renderSettings();
  }
});

// 復習カードは本文をタップしても答えが開くようにする
document.addEventListener('click', (ev) => {
  const q = ev.target.closest('.card[data-type="review"] .quiz-q');
  if (q) revealAnswer(q.closest('.card'));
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

// PC 向け: 画面内で一番上にある未判定カードをキーボードで判定する
document.addEventListener('keydown', (ev) => {
  if (currentTab !== 'feed' || !$('#thread').hidden || ev.target.closest('textarea, input')) return;
  const card = [...document.querySelectorAll('#feed-list .card:not(.leaving)')]
    .find((c) => c.dataset.type !== 'explain' && c.getBoundingClientRect().bottom > 80);
  if (!card) return;
  const isNew = card.dataset.type === 'new';
  if (ev.key === 'ArrowRight') { ev.preventDefault(); commitJudge(card, isNew ? 'known' : 'remembered'); }
  else if (ev.key === 'ArrowLeft') { ev.preventDefault(); commitJudge(card, isNew ? 'unknown' : 'forgot'); }
  else if (ev.key === ' ' && !isNew) { ev.preventDefault(); revealAnswer(card); }
});

window.addEventListener('popstate', (ev) => {
  if (ev.state?.thread) openThread(ev.state.thread, false);
  else closeThread();
});

// ---------- 起動 ----------

async function main() {
  await loadTopics();
  setupSwipe($('#view'));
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
