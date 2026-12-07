// Learn Feed: SNS のタイムライン風に学習コンテンツを読む静的 PWA
// 進捗はサーバーに送らず、端末の localStorage にだけ保存する

const STORE_KEY = 'learn-feed:v1';
const BATCH = 20;

// ---------- 状態 ----------

const defaultState = () => ({
  read: {},          // "topicId/postId" -> 既読にした時刻
  bookmarks: {},     // "topicId/postId" -> 保存した時刻
  disabled: {},      // topicId -> true (フィードに流さない)
  customTopics: [],  // 端末から追加したトピック (JSON そのもの)
  showRead: false,   // フィードに既読も出すか
  mode: 'order',     // order: カリキュラム順 / shuffle: ランダム
});

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return defaultState();
    return { ...defaultState(), ...JSON.parse(raw) };
  } catch {
    // プライベートブラウズなどで localStorage が使えなくても読めるようにする
    return defaultState();
  }
}

let state = loadState();

function saveState() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    toast('この端末では進捗を保存できません');
  }
}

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
  topics = next;
}

const keyOf = (topicId, postId) => `${topicId}/${postId}`;

function chapterTitle(topic, chapterId) {
  return topic.chapters?.find((c) => c.id === chapterId)?.title ?? '';
}

function topicProgress(topic, chapterId) {
  const posts = chapterId ? topic.posts.filter((p) => p.chapter === chapterId) : topic.posts;
  const done = posts.filter((p) => state.read[keyOf(topic.id, p.id)]).length;
  return { done, total: posts.length };
}

// ---------- フィードの組み立て ----------

// 絞り込み (トピック・章) はセッション内だけ保持する
let filter = null; // { topicId, chapterId? }
// このセッションで既読にした投稿は、表示中のフィードから急に消えないよう残す
const readThisSession = new Set();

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

function buildFeed() {
  const visible = (t, p) => {
    const k = keyOf(t.id, p.id);
    return state.showRead || !state.read[k] || readThisSession.has(k);
  };

  let sources = [...topics.values()].filter((t) => !state.disabled[t.id]);
  if (filter) sources = [...topics.values()].filter((t) => t.id === filter.topicId);

  const queues = sources.map((t) =>
    t.posts
      .filter((p) => !filter?.chapterId || p.chapter === filter.chapterId)
      .filter((p) => visible(t, p))
      .map((p) => ({ topic: t, post: p })),
  );

  if (state.mode === 'shuffle') {
    const today = Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''));
    return seededShuffle(queues.flat(), today);
  }

  // カリキュラム順: 各トピックの順番は守りつつ、トピックを交互に混ぜてタイムラインらしくする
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

function postCard(topic, post) {
  const k = keyOf(topic.id, post.id);
  const isRead = !!state.read[k];
  const isStar = !!state.bookmarks[k];
  const replies = post.thread?.length ?? 0;
  const ch = chapterTitle(topic, post.chapter);
  return `
  <article class="post ${isRead ? 'is-read' : ''}" data-key="${esc(k)}">
    ${avatar(topic)}
    <div class="post-main">
      <div class="post-head">
        <span class="post-name">${esc(topic.title)}</span>
        <span class="post-handle">${ch ? '· ' + esc(ch) : ''}</span>
      </div>
      <div class="post-text" data-open>${rich(post.text)}</div>
      <div class="post-actions">
        <button class="act" data-open aria-label="スレッドを開く">💬 ${replies || ''}</button>
        <button class="act read ${isRead ? 'is-on' : ''}" data-toggle-read aria-label="既読">✓ ${isRead ? '既読' : ''}</button>
        <button class="act star ${isStar ? 'is-on' : ''}" data-toggle-star aria-label="保存">${isStar ? '★' : '☆'}</button>
        <button class="act" data-share aria-label="共有">↗</button>
      </div>
    </div>
  </article>`;
}

function refreshCard(k) {
  for (const el of document.querySelectorAll(`.post[data-key="${CSS.escape(k)}"]`)) {
    const [tid, pid] = k.split('/');
    const t = topics.get(tid);
    const p = t?.posts.find((x) => x.id === pid);
    if (!p) continue;
    const tmp = document.createElement('div');
    tmp.innerHTML = postCard(t, p);
    const fresh = tmp.firstElementChild;
    el.replaceWith(fresh);
    readObserver?.observe(fresh);
  }
}

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.hidden = true; }, 2200);
}

function setRead(k, on) {
  if (on) { state.read[k] = Date.now(); readThisSession.add(k); } else delete state.read[k];
  saveState();
}

// ---------- 既読の自動判定 ----------

// 投稿がまるごと画面の上へ流れていったら「読んだ」とみなす (SNS のように流し読みするため)
let readObserver = null;
function setupReadObserver() {
  readObserver?.disconnect();
  readObserver = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting || e.boundingClientRect.top > 0) continue;
      const k = e.target.dataset.key;
      if (!state.read[k]) {
        setRead(k, true);
        e.target.classList.add('is-read');
        const btn = e.target.querySelector('[data-toggle-read]');
        btn.classList.add('is-on');
        btn.textContent = '✓ 既読';
      }
    }
  }, { threshold: 0 });
}

// ---------- 画面: ホーム ----------

let feedItems = [];
let feedRendered = 0;
let moreObserver = null;

function renderFeed() {
  setTitle('ホーム', `
    <button class="pill ${state.mode === 'order' ? 'is-on' : ''}" data-mode="order">順番</button>
    <button class="pill ${state.mode === 'shuffle' ? 'is-on' : ''}" data-mode="shuffle">シャッフル</button>`);

  feedItems = buildFeed();
  feedRendered = 0;
  const view = $('#view');
  let head = '';
  if (filter) {
    const t = topics.get(filter.topicId);
    const label = t ? t.title + (filter.chapterId ? ' / ' + chapterTitle(t, filter.chapterId) : '') : '';
    head = `<div class="filterbar">絞り込み中 <span class="chip">${esc(label)} <button data-clear-filter aria-label="解除">✕</button></span></div>`;
  }
  if (feedItems.length === 0) {
    view.innerHTML = head + `<div class="empty"><strong>すべて読みました</strong>トピックを追加するか、設定で「既読も表示」をオンにしてください。</div>`;
    return;
  }
  view.innerHTML = head + `<div id="feed-list"></div><div class="sentinel" id="sentinel"></div>`;
  setupReadObserver();
  appendFeed();

  moreObserver?.disconnect();
  moreObserver = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) appendFeed(); }, { rootMargin: '800px' });
  moreObserver.observe($('#sentinel'));
}

function appendFeed() {
  const list = $('#feed-list');
  if (!list || feedRendered >= feedItems.length) return;
  const slice = feedItems.slice(feedRendered, feedRendered + BATCH);
  feedRendered += slice.length;
  list.insertAdjacentHTML('beforeend', slice.map(({ topic, post }) => postCard(topic, post)).join(''));
  for (const el of list.querySelectorAll('.post:not([data-observed])')) {
    el.dataset.observed = '1';
    readObserver.observe(el);
  }
  if (feedRendered >= feedItems.length) {
    $('#sentinel')?.insertAdjacentHTML('beforebegin', `<div class="empty">ここまでです 🎉</div>`);
  }
}

// ---------- 画面: トピック ----------

function renderTopics() {
  setTitle('トピック', '');
  const items = [...topics.values()].map((t) => {
    const { done, total } = topicProgress(t);
    const pct = total ? Math.round((done / total) * 100) : 0;
    const chapters = (t.chapters ?? []).map((c) => {
      const cp = topicProgress(t, c.id);
      return `<li><button data-filter-topic="${esc(t.id)}" data-filter-chapter="${esc(c.id)}">${esc(c.title)}</button><span class="count">${cp.done}/${cp.total}</span></li>`;
    }).join('');
    return `
    <div class="topic">
      <div class="topic-head">
        ${avatar(t)}
        <button class="topic-title" data-filter-topic="${esc(t.id)}" style="text-align:left">${esc(t.title)}</button>
        <label class="switch" aria-label="フィードに流す"><input type="checkbox" data-enable="${esc(t.id)}" ${state.disabled[t.id] ? '' : 'checked'}><span></span></label>
      </div>
      ${t.description ? `<p class="topic-desc">${esc(t.description)}</p>` : ''}
      <div class="progress"><span style="width:${pct}%"></span></div>
      <div class="progress-label">${done} / ${total} 既読 (${pct}%)${t.builtin ? '' : ' · 端末で追加'}</div>
      <details><summary class="progress-label">章ごとに読む</summary><ul class="chapters">${chapters}</ul></details>
      ${t.builtin ? '' : `<div class="row" style="margin-top:8px"><button class="btn secondary" data-remove-topic="${esc(t.id)}">このトピックを削除</button></div>`}
    </div>`;
  }).join('');

  $('#view').innerHTML = items + `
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

// ---------- 画面: 保存 ----------

function renderBookmarks() {
  setTitle('保存', '');
  const items = Object.entries(state.bookmarks)
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => {
      const [tid, pid] = k.split('/');
      const t = topics.get(tid);
      const p = t?.posts.find((x) => x.id === pid);
      return p ? postCard(t, p) : '';
    }).join('');
  $('#view').innerHTML = items || `<div class="empty"><strong>保存した投稿はありません</strong>☆ を押すとここに集まります。</div>`;
}

// ---------- 画面: 設定 ----------

function renderSettings() {
  setTitle('設定', '');
  const readCount = Object.keys(state.read).length;
  $('#view').innerHTML = `
    <div class="section">
      <h2>表示</h2>
      <div class="row"><label class="switch"><input type="checkbox" id="show-read" ${state.showRead ? 'checked' : ''}><span></span></label><span>フィードに既読の投稿も表示する</span></div>
    </div>
    <div class="section">
      <h2>進捗の移行</h2>
      <p>進捗はこの端末にだけ保存されています (既読 ${readCount} 件)。別の端末に移すときは、書き出したファイルを相手の端末で読み込んでください。読み込むと既読と保存は合算されます。</p>
      <div class="row">
        <button class="btn" id="export">書き出す</button>
        <button class="btn secondary" id="import">読み込む</button>
        <input type="file" id="import-file" accept="application/json,.json" hidden>
      </div>
    </div>
    <div class="section">
      <h2>リセット</h2>
      <p>既読と保存をすべて消します。追加したトピックは残ります。</p>
      <button class="btn danger" id="reset">進捗をリセット</button>
    </div>
    <div class="section">
      <h2>ホーム画面に追加</h2>
      <p>iPhone は Safari の共有ボタンから「ホーム画面に追加」、Android は Chrome のメニューから「アプリをインストール」を選ぶと、アプリのように全画面で開けます。一度開いた内容はオフラインでも読めます。</p>
    </div>`;
}

function exportProgress() {
  const data = { app: 'learn-feed', version: 1, exportedAt: new Date().toISOString(), state };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `learn-feed-progress-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importProgress(file) {
  const data = JSON.parse(await file.text());
  if (data.app !== 'learn-feed' || !data.state) throw new Error('Learn Feed の進捗ファイルではありません');
  const s = data.state;
  // 端末間で進め方が違っても失わないよう、上書きではなく合算する
  state.read = { ...s.read, ...state.read };
  state.bookmarks = { ...s.bookmarks, ...state.bookmarks };
  const ids = new Set(state.customTopics.map((t) => t.id));
  state.customTopics = state.customTopics.concat((s.customTopics ?? []).filter((t) => !ids.has(t.id)));
  saveState();
  await loadTopics();
  toast('進捗を読み込みました');
  renderSettings();
}

// ---------- スレッド ----------

function findPost(k) {
  const [tid, pid] = k.split('/');
  const t = topics.get(tid);
  const p = t?.posts.find((x) => x.id === pid);
  return p ? { topic: t, post: p } : null;
}

function openThread(k, push = true) {
  const found = findPost(k);
  if (!found) return;
  const { topic, post } = found;
  // スレッドを開いたら読んだことにする
  if (!state.read[k]) { setRead(k, true); refreshCard(k); }

  const replies = (post.thread ?? []).map((r) => `
    <div class="reply"><div class="reply-line"></div><div class="reply-text">${rich(r)}</div></div>`).join('');
  const sources = (post.sources ?? [])
    .map((s) => ({ ...s, href: safeUrl(s.url) }))
    .filter((s) => s.href)
    .map((s) => `<li><a href="${esc(s.href)}" target="_blank" rel="noopener noreferrer">${esc(s.title || s.href)}</a></li>`).join('');

  // 同じトピック内の前後へ移れるようにして、スレッドだけで章を読み進められるようにする
  const i = topic.posts.indexOf(post);
  const prev = topic.posts[i - 1];
  const next = topic.posts[i + 1];

  $('#thread-body').innerHTML = postCard(topic, post) + replies +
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

function setTitle(title, actions) {
  $('#view-title').textContent = title;
  $('#topbar-actions').innerHTML = actions;
}

function render() {
  for (const b of document.querySelectorAll('.tab')) b.classList.toggle('is-active', b.dataset.tab === currentTab);
  ({ feed: renderFeed, topics: renderTopics, bookmarks: renderBookmarks, settings: renderSettings })[currentTab]();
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
    // 同じタブをもう一度押したら先頭へ戻る (SNS アプリの慣習)
    if (t.dataset.tab === currentTab) { window.scrollTo({ top: 0, behavior: 'smooth' }); if (currentTab === 'feed') renderFeed(); return; }
    return go(t.dataset.tab);
  }
  if (t.dataset.mode) { state.mode = t.dataset.mode; saveState(); return renderFeed(); }
  if (t.hasAttribute('data-clear-filter')) { filter = null; return renderFeed(); }
  if (t.dataset.filterTopic) {
    filter = { topicId: t.dataset.filterTopic, chapterId: t.dataset.filterChapter };
    return go('feed');
  }
  if (t.dataset.goto) return openThread(t.dataset.goto, false);
  if (t.dataset.removeTopic) {
    if (!confirm('このトピックを端末から削除しますか？')) return;
    state.customTopics = state.customTopics.filter((x) => x.id !== t.dataset.removeTopic);
    saveState(); await loadTopics(); return renderTopics();
  }

  const card = t.closest('.post');
  if (card) {
    const k = card.dataset.key;
    if (t.hasAttribute('data-toggle-read')) { setRead(k, !state.read[k]); return refreshCard(k); }
    if (t.hasAttribute('data-toggle-star')) {
      if (state.bookmarks[k]) delete state.bookmarks[k]; else state.bookmarks[k] = Date.now();
      saveState(); refreshCard(k);
      if (currentTab === 'bookmarks') renderBookmarks();
      return;
    }
    if (t.hasAttribute('data-share')) {
      const url = `${location.origin}${location.pathname}#t=${encodeURIComponent(k)}`;
      const text = findPost(k)?.post.text.slice(0, 100) ?? '';
      if (navigator.share) navigator.share({ title: 'Learn Feed', text, url }).catch(() => {});
      else { await navigator.clipboard?.writeText(url); toast('リンクをコピーしました'); }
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
    if (!confirm('既読と保存をすべて消しますか？')) return;
    state.read = {}; state.bookmarks = {}; readThisSession.clear(); saveState();
    toast('リセットしました'); return renderSettings();
  }
});

document.addEventListener('change', async (ev) => {
  const t = ev.target;
  if (t.dataset.enable) {
    if (t.checked) delete state.disabled[t.dataset.enable]; else state.disabled[t.dataset.enable] = true;
    return saveState();
  }
  if (t.id === 'show-read') { state.showRead = t.checked; return saveState(); }
  if (t.id === 'topic-file' && t.files[0]) {
    try { await addCustomTopic(JSON.parse(await t.files[0].text())); } catch (e) { toast(`追加できませんでした: ${e.message}`); }
    t.value = '';
  }
  if (t.id === 'import-file' && t.files[0]) {
    try { await importProgress(t.files[0]); } catch (e) { toast(`読み込めませんでした: ${e.message}`); }
    t.value = '';
  }
});

window.addEventListener('popstate', (ev) => {
  if (ev.state?.thread) openThread(ev.state.thread, false);
  else closeThread();
});

// ---------- 起動 ----------

async function main() {
  await loadTopics();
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
