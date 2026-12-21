const STORAGE_KEY = 'siva_gita_pwa_state_v2';
let chapters = [];
let currentChapter = null;
let currentLang = 'ta'; // 'ta' default, 'sa' adjacent tab
const scriptCache = new Map();

function loadState() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch { return {}; }
}
function saveState(patch) {
  const next = { ...loadState(), ...patch };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

async function init() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  const res = await fetch('./data/chapters.json');
  chapters = await res.json();
  renderChapterGrid();

  document.getElementById('homeBtn').addEventListener('click', showHome);
  document.getElementById('backBtn').addEventListener('click', showHome);
  document.getElementById('tabTamil').addEventListener('click', () => switchLang('ta'));
  document.getElementById('tabSanskrit').addEventListener('click', () => switchLang('sa'));

  document.getElementById('exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(loadState(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'siva-gita-state.json';
    a.click();
  });

  document.getElementById('importInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const data = JSON.parse(await file.text());
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    if (data.lastChapter) openChapter(data.lastChapter, data.lastLang || 'ta');
  });
}

function renderChapterGrid() {
  const grid = document.getElementById('chapterGrid');
  grid.innerHTML = '';
  for (const ch of chapters) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ch-icon-card';
    btn.innerHTML = `
      <div class="ch-glyph">${String(ch.id).padStart(2, '0')}</div>
      <div class="ch-num">Chapter ${ch.id}</div>
      <div class="ch-title-ta">${ch.title_ta}</div>
      <div class="ch-title-en">${ch.title_en}</div>
      <div class="ch-meta">${ch.sa_verses} verses • ${ch.youtube ? 'Audio' : 'No audio'}</div>
    `;
    btn.onclick = () => openChapter(ch.id, 'ta');
    grid.appendChild(btn);
  }
}

function showHome() {
  document.getElementById('chapterView').classList.add('hidden');
  document.getElementById('homeView').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function openChapter(id, lang = 'ta') {
  const ch = chapters.find(c => c.id === id);
  if (!ch) return;
  currentChapter = ch;
  currentLang = lang === 'sa' ? 'sa' : 'ta';
  saveState({ lastChapter: id, lastLang: currentLang });

  document.getElementById('homeView').classList.add('hidden');
  document.getElementById('chapterView').classList.remove('hidden');
  document.getElementById('chapterCounter').textContent = `Chapter ${ch.id} of ${chapters.length}`;

  document.getElementById('chapterTitleBlock').innerHTML = `
    <h1>${ch.id}. ${ch.title_ta}</h1>
    <p class="sub">${ch.title_en} • ${ch.title_sa}</p>
  `;

  renderAudio(ch);
  updateTabButtons();
  await renderFullScript(ch, currentLang);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderAudio(ch) {
  const box = document.getElementById('audioSection');
  if (ch.youtube && ch.youtube.video_id) {
    box.innerHTML = `
      <div class="audio-head">
        <strong>Audio Track (${ch.youtube.channel} • ${ch.youtube.duration})</strong>
        <a href="${ch.youtube.url}" target="_blank" rel="noopener" style="color:var(--accent)">Open on YouTube ↗</a>
      </div>
      <div class="audio-frame">
        <iframe src="https://www.youtube.com/embed/${ch.youtube.video_id}" title="${ch.title_en}"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
      </div>
    `;
  } else {
    box.innerHTML = `<span class="muted">No audio track linked yet for Chapter ${ch.id}.</span>`;
  }
}

function updateTabButtons() {
  const taBtn = document.getElementById('tabTamil');
  const saBtn = document.getElementById('tabSanskrit');
  const isTa = currentLang === 'ta';
  taBtn.classList.toggle('active', isTa);
  saBtn.classList.toggle('active', !isTa);
  taBtn.setAttribute('aria-selected', String(isTa));
  saBtn.setAttribute('aria-selected', String(!isTa));
}

async function switchLang(lang) {
  if (!currentChapter) return;
  currentLang = lang;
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
    scriptCache.set(ch.slug, data);
    return data;
  } catch {
    return null;
  }
}

async function renderFullScript(ch, lang) {
  const panel = document.getElementById('scriptPanel');
  const data = await getChapterData(ch);
  const label = lang === 'ta' ? 'Tamil Full Script (தமிழ்)' : 'Sanskrit Full Script (संस्कृतम्)';

  if (!data || !Array.isArray(data.verses) || data.verses.length === 0) {
    panel.innerHTML = `
      <div class="script-header">
        <strong>${label}</strong>
        <span class="muted">Pending content</span>
      </div>
      <p class="muted">Full ${lang === 'ta' ? 'Tamil' : 'Sanskrit'} script for Chapter ${ch.id} has not been added to <code>data/${ch.slug}.json</code> yet.</p>
    `;
    return;
  }

  const fullText = data.verses.map(v => {
    const line = lang === 'ta' ? (v.ta || '') : (v.sa || '');
    return `[${v.n}] ${line}`;
  }).join('\n\n');

  panel.innerHTML = `
    <div class="script-header">
      <strong>${label}</strong>
      <span class="muted">${data.verses.length} verses</span>
    </div>
    <div class="full-script-text ${lang}">${fullText}</div>
  `;
}

init();
