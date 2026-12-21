const STORAGE_KEY = 'siva_gita_pwa_state_v3';
let chapters = [];
let currentChapter = null;
let currentLang = 'ta';
const scriptCache = new Map();

const $ = (id) => document.getElementById(id);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[c]));

function loadState() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); }
  catch { return {}; }
}
function saveState(patch) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...loadState(), ...patch })); }
  catch (err) { console.warn('Could not save reading position.', err); }
}

async function init() {
  registerServiceWorker();
  try {
    const res = await fetch('./data/chapters.json');
    if (!res.ok) throw new Error(`Chapter index unavailable (${res.status})`);
    chapters = await res.json();
    if (!Array.isArray(chapters)) throw new Error('Invalid chapter index.');
    renderChapterGrid();
    bindEvents();
    const state = loadState();
    if (state.lastChapter && chapters.some(c => c.id === state.lastChapter)) {
      await openChapter(state.lastChapter, state.lastLang || 'ta');
    }
  } catch (err) {
    $('chapterGrid').innerHTML = `<p class="muted">Unable to load chapter list. Check that the <code>data/chapters.json</code> file is uploaded to GitHub.</p>`;
    console.error(err);
  }
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(console.warn));
  }
}
function bindEvents() {
  $('homeBtn').addEventListener('click', showHome);
  $('backBtn').addEventListener('click', showHome);
  $('tabTamil').addEventListener('click', () => switchLang('ta'));
  $('tabSanskrit').addEventListener('click', () => switchLang('sa'));
  $('prevChapterBtn').addEventListener('click', () => moveChapter(-1));
  $('nextChapterBtn').addEventListener('click', () => moveChapter(1));
  $('exportBtn').addEventListener('click', exportData);
  $('importInput').addEventListener('change', importData);
}

function renderChapterGrid() {
  const grid = $('chapterGrid');
  grid.replaceChildren();
  for (const ch of chapters) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ch-icon-card';
    btn.innerHTML = `<div class="ch-glyph">${String(ch.id).padStart(2,'0')}</div>
      <div class="ch-num">Chapter ${ch.id}</div>
      <div class="ch-title-ta">${esc(ch.title_ta)}</div>
      <div class="ch-title-en">${esc(ch.title_en)}</div>
      <div class="ch-meta">${ch.youtube?.video_id ? 'Audio linked' : 'Audio pending'}</div>`;
    btn.addEventListener('click', () => openChapter(ch.id, 'ta'));
    grid.appendChild(btn);
  }
}
function showHome() {
  $('chapterView').classList.add('hidden');
  $('homeView').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
async function openChapter(id, lang = 'ta') {
  const ch = chapters.find(c => c.id === Number(id));
  if (!ch) return;
  currentChapter = ch;
  currentLang = lang === 'sa' ? 'sa' : 'ta';
  saveState({ lastChapter: ch.id, lastLang: currentLang });
  $('homeView').classList.add('hidden');
  $('chapterView').classList.remove('hidden');
  $('chapterCounter').textContent = `Chapter ${ch.id} of ${chapters.length}`;
  $('chapterTitleBlock').innerHTML = `<h1>${ch.id}. ${esc(ch.title_ta)}</h1>
    <p class="sub">${esc(ch.title_en)} • ${esc(ch.title_sa)}</p>`;
  renderAudio(ch);
  updateTabButtons();
  updatePager();
  await renderFullScript(ch, currentLang);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function renderAudio(ch) {
  const box = $('audioSection');
  const yt = ch.youtube;
  if (yt?.video_id) {
    box.innerHTML = `<div class="audio-head"><strong>Audio Track (${esc(yt.channel || 'YouTube')} • ${esc(yt.duration || '')})</strong>
      <a href="https://www.youtube.com/watch?v=${encodeURIComponent(yt.video_id)}" target="_blank" rel="noopener" style="color:var(--accent)">Open on YouTube ↗</a></div>
      <div class="audio-frame"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt.video_id)}"
      title="${esc(ch.title_en)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>`;
  } else {
    box.innerHTML = `<span class="muted">No audio track linked yet for Chapter ${ch.id}.</span>`;
  }
}
function updateTabButtons() {
  const isTa = currentLang === 'ta';
  $('tabTamil').classList.toggle('active', isTa);
  $('tabSanskrit').classList.toggle('active', !isTa);
  $('tabTamil').setAttribute('aria-selected', String(isTa));
  $('tabSanskrit').setAttribute('aria-selected', String(!isTa));
}
async function switchLang(lang) {
  if (!currentChapter) return;
  currentLang = lang === 'sa' ? 'sa' : 'ta';
  saveState({ lastChapter: currentChapter.id, lastLang: currentLang });
  updateTabButtons();
  await renderFullScript(currentChapter, currentLang);
}
async function getChapterData(ch) {
  if (scriptCache.has(ch.slug)) return scriptCache.get(ch.slug);
  try {
    const r = await fetch(`./data/${ch.slug}.json`);
    if (!r.ok) return null;
    const data = await r.json();
    if (!data || !Array.isArray(data.verses)) return null;
    scriptCache.set(ch.slug, data);
    return data;
  } catch { return null; }
}
function verseText(v, lang) {
  // Tamil and Sanskrit numbering are independent. Use n_ta / n_sa when supplied;
  // fall back to n for older JSON. Text is kept as literal Unicode, including
  // superscript phonetic markers such as க¹, க², க³ or explicit Unicode superscripts.
  const number = lang === 'ta' ? (v.n_ta ?? v.n) : (v.n_sa ?? v.n);
  const line = lang === 'ta' ? (v.ta || '') : (v.sa || '');
  if (number === undefined || number === null || number === '') return line;
  return `[${number}] ${line}`;
}
async function renderFullScript(ch, lang) {
  const panel = $('scriptPanel');
  const data = await getChapterData(ch);
  const label = lang === 'ta' ? 'Tamil Full Script (தமிழ்)' : 'Sanskrit Full Script (संस्कृतम्)';
  const verses = data?.verses || [];
  const lines = verses.map(v => verseText(v, lang)).filter(Boolean);
  const script = lines.join('\n\n');
  if (!script.trim()) {
    panel.innerHTML = `<div class="script-header"><strong>${label}</strong><span class="muted">Pending content</span></div>
      <p class="muted">Full ${lang === 'ta' ? 'Tamil' : 'Sanskrit'} script for Chapter ${ch.id} has not been added to <code>data/${ch.slug}.json</code> yet.</p>`;
    return;
  }
  panel.innerHTML = `<div class="script-header"><strong>${label}</strong><span class="muted">Source transcription</span></div>
    <p class="muted ocr-note">Transcribed from the supplied PDF using OCR. Please compare with the original PDF for exact spelling and phonetic superscript marks.</p>
    <div class="full-script-text ${lang}"></div>`;
  // textContent prevents markup in source text from being interpreted; line breaks are preserved by CSS.
  panel.querySelector('.full-script-text').textContent = script;
}
function updatePager() {
  const index = chapters.findIndex(c => c.id === currentChapter.id);
  $('prevChapterBtn').disabled = index <= 0;
  $('nextChapterBtn').disabled = index >= chapters.length - 1;
}
function moveChapter(delta) {
  if (!currentChapter) return;
  const index = chapters.findIndex(c => c.id === currentChapter.id);
  const next = chapters[index + delta];
  if (next) openChapter(next.id, currentLang);
}
function exportData() {
  const payload = { schema: 'siva-gita-reading-state-v1', ...loadState() };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'siva-gita-reading-state.json'; a.click();
  URL.revokeObjectURL(url);
}
async function importData(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('JSON must contain an object.');
    const safe = {};
    if (Number.isInteger(data.lastChapter) && chapters.some(c => c.id === data.lastChapter)) safe.lastChapter = data.lastChapter;
    if (data.lastLang === 'ta' || data.lastLang === 'sa') safe.lastLang = data.lastLang;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
    if (safe.lastChapter) await openChapter(safe.lastChapter, safe.lastLang || 'ta');
    alert('Reading position imported.');
  } catch (err) { alert(`Could not import this JSON: ${err.message}`); }
  finally { event.target.value = ''; }
}
init();
