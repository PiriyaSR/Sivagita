'use strict';
const STATE_KEY = 'siva-gita-reader-v3';
const state = readState();
let chapters = [];
let activeChapter = null;
let activeLanguage = state.language === 'sa' ? 'sa' : 'ta';
const chapterCache = new Map();
let activeAudioUrl = null;
const AUDIO_DB = 'siva-gita-audio-library';
const AUDIO_STORE = 'chapter-audio';
const $ = id => document.getElementById(id);

function readState(){try{return JSON.parse(localStorage.getItem(STATE_KEY)||'{}')}catch{return {}}}
function saveState(patch){Object.assign(state,patch);try{localStorage.setItem(STATE_KEY,JSON.stringify(state))}catch{setStatus('Could not save preferences on this device.')}}
function setStatus(message){const el=$('offlineStatus');if(el)el.textContent=message}
function safeText(value){return typeof value==='string'?value:''}

async function init(){
  bindEvents();
  try{
    const response=await fetch('./data/chapters.json');
    if(!response.ok)throw new Error(`Chapter index request failed (${response.status})`);
    chapters=await response.json();
    if(!Array.isArray(chapters)||chapters.length!==3)throw new Error('Chapter index must contain 3 chapters.');
    renderChapterGrid();
    setStatus(navigator.onLine?'Ready for reading.':'Offline mode.');
    if(state.lastChapter)await openChapter(Number(state.lastChapter),state.language||'ta',false);
  }catch(error){
    $('homeView').innerHTML=`<div class="pending-box"><h1>Unable to load the chapter index</h1><p>Open the app once while online so the chapter list can be cached. Then reload.</p><p class="muted">${safeText(error.message)}</p></div>`;
  }
  if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').catch(()=>setStatus('Offline caching could not be enabled.'))}
  window.addEventListener('online',()=>setStatus('Online · offline reading cache available.'));
  window.addEventListener('offline',()=>setStatus('Offline mode · cached chapters remain available.'));
}
function bindEvents(){
  $('homeBtn').addEventListener('click',showHome);$('backBtn').addEventListener('click',showHome);
  $('tabTamil').addEventListener('click',()=>switchLanguage('ta'));$('tabSanskrit').addEventListener('click',()=>switchLanguage('sa'));
  $('prevChapter').addEventListener('click',()=>moveChapter(-1));$('nextChapter').addEventListener('click',()=>moveChapter(1));
  $('decreaseText').addEventListener('click',()=>changeTextSize(-.1));$('increaseText').addEventListener('click',()=>changeTextSize(.1));
  $('exportBtn').addEventListener('click',exportState);
  $('importInput').addEventListener('change',importState);
}
function renderChapterGrid(){
  const grid=$('chapterGrid');grid.replaceChildren();
  chapters.forEach(ch=>{
    const button=document.createElement('button');button.type='button';button.className='chapter-card';
    const num=document.createElement('span');num.className='chapter-number';num.textContent=String(ch.id).padStart(2,'0');
    const label=document.createElement('span');label.className='chapter-label';label.textContent=`CHAPTER ${ch.id}`;
    const name=document.createElement('span');name.className='chapter-name';name.textContent=ch.title_ta||'தமிழ் தலைப்பு சேர்க்கப்படவில்லை';
    const en=document.createElement('span');en.className='chapter-english';en.textContent=ch.title_en;
    button.append(num,label,name,en);button.addEventListener('click',()=>openChapter(ch.id,'ta'));grid.append(button);
  });
}
function showHome(){$('chapterView').classList.add('hidden');$('homeView').classList.remove('hidden');window.scrollTo({top:0,behavior:'smooth'})}
async function openChapter(id,language='ta',scroll=true){
  const ch=chapters.find(item=>item.id===Number(id));if(!ch)return;
  activeChapter=ch;activeLanguage=language==='sa'?'sa':'ta';saveState({lastChapter:ch.id,language:activeLanguage});
  $('homeView').classList.add('hidden');$('chapterView').classList.remove('hidden');
  $('chapterCounter').textContent=`CHAPTER ${ch.id} / ${chapters.length}`;
  $('chapterTitle').textContent=ch.title_ta||`அத்தியாயம் ${ch.id}`;
  $('chapterTitleEn').textContent=ch.title_en||'';$('chapterTitleSa').textContent=ch.title_sa||'';
  await renderAudio(ch);updateLanguageTabs();updatePagination();await renderScript();
  if(scroll)window.scrollTo({top:0,behavior:'smooth'});
}
function openAudioDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(AUDIO_DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(AUDIO_STORE))req.result.createObjectStore(AUDIO_STORE)};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function getChapterAudio(id){const db=await openAudioDB();return new Promise((resolve,reject)=>{const tx=db.transaction(AUDIO_STORE,'readonly');const req=tx.objectStore(AUDIO_STORE).get(String(id));req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error)})}
async function saveChapterAudio(id,file){const db=await openAudioDB();return new Promise((resolve,reject)=>{const tx=db.transaction(AUDIO_STORE,'readwrite');tx.objectStore(AUDIO_STORE).put({blob:file,name:file.name,type:file.type||'audio/mpeg',savedAt:Date.now()},String(id));tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
async function deleteChapterAudio(id){const db=await openAudioDB();return new Promise((resolve,reject)=>{const tx=db.transaction(AUDIO_STORE,'readwrite');tx.objectStore(AUDIO_STORE).delete(String(id));tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)})}
function expectedAudioName(id){return `chapter-${String(id).padStart(2,'0')}.mp3`}
async function renderAudio(ch){
  const box=$('audioSection');box.replaceChildren();
  const top=document.createElement('div');top.className='audio-top';
  const title=document.createElement('strong');title.textContent='Chapter audio';top.append(title);
  const audioPath=`./data/audio/${expectedAudioName(ch.id)}`;
  // Audio is served from the GitHub repository, so the same file is available
  // to every visitor and can be cached by the service worker for offline use.
  try{
    const response=await fetch(audioPath,{method:'HEAD',cache:'no-store'});
    if(response.ok){
      const player=document.createElement('audio');player.className='local-audio-player';player.controls=true;player.preload='metadata';player.src=audioPath;player.setAttribute('aria-label',`${ch.title_en} chapter audio`);
      box.append(top,player);
      const info=document.createElement('p');info.className='audio-file-info';info.textContent=`Repository audio · ${expectedAudioName(ch.id)} · cached for offline playback after it has been loaded online.`;box.append(info);
      return;
    }
  }catch{}
  if(ch.audio?.url){const link=document.createElement('a');link.className='audio-link';link.href=ch.audio.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open YouTube audio ↗';top.append(link)}
  box.append(top);
  if(ch.audio?.video_id){const frame=document.createElement('div');frame.className='audio-frame';const iframe=document.createElement('iframe');iframe.src=`https://www.youtube-nocookie.com/embed/${encodeURIComponent(ch.audio.video_id)}`;iframe.title=`${ch.title_en} audio`;iframe.loading='lazy';iframe.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';iframe.allowFullscreen=true;frame.append(iframe);box.append(frame)}
  const note=document.createElement('p');note.className='audio-empty';note.textContent=`No repository MP3 found. Add ${expectedAudioName(ch.id)} to data/audio/ in your GitHub repository. YouTube playback needs internet.`;box.append(note);
}
function expectedAudioName(id){return `chapter-${String(id).padStart(2,'0')}.mp3`}

function updateLanguageTabs(){const ta=activeLanguage==='ta';$('tabTamil').classList.toggle('active',ta);$('tabSanskrit').classList.toggle('active',!ta);$('tabTamil').setAttribute('aria-selected',String(ta));$('tabSanskrit').setAttribute('aria-selected',String(!ta))}
async function switchLanguage(language){if(!activeChapter)return;activeLanguage=language;saveState({language});updateLanguageTabs();await renderScript()}
async function loadChapterData(ch){if(chapterCache.has(ch.id))return chapterCache.get(ch.id);try{const r=await fetch(`./data/ch-${String(ch.id).padStart(2,'0')}.json`);if(!r.ok)throw new Error('not available');const data=await r.json();chapterCache.set(ch.id,data);return data}catch{return null}}
async function renderScript(){
  const panel=$('scriptPanel');panel.replaceChildren();const data=await loadChapterData(activeChapter);
  const heading=document.createElement('div');heading.className='script-heading';
  const label=document.createElement('strong');label.textContent='சம்ஸ்கிருத மூலம் · தமிழ் எழுத்தில்';
  const count=document.createElement('span');count.textContent=data?.verses?.length?`${data.verses.length} verses`:'Content unavailable';heading.append(label,count);panel.append(heading);
  if(!data||!Array.isArray(data.blocks)||!data.blocks.length){const empty=document.createElement('p');empty.className='pending-box';empty.textContent='Chapter text is unavailable.';panel.append(empty);return}
  const list=document.createElement('div');list.className='verse-list';list.style.setProperty('--script-size',`${state.textSize||1.18}rem`);
  data.blocks.forEach(block=>{
    if(block.type==='speaker'){
      const speaker=document.createElement('p');speaker.className='speaker-label';speaker.textContent=block.text;list.append(speaker);return;
    }
    const p=document.createElement('div');p.className='verse';
    const content=document.createElement('span');content.className='verse-lines';
    (block.lines||[]).forEach(line=>{const row=document.createElement('span');row.className='verse-line';row.textContent=line;content.append(row)});
    if(block.source_number_present===false){const note=document.createElement('small');note.className='source-note';note.textContent='Verse 14 · number inferred from sequence; not printed in the source file.';content.append(note)}
    p.append(content);list.append(p);
  });
  panel.append(list);
}
function updatePagination(){$('prevChapter').disabled=activeChapter.id===1;$('nextChapter').disabled=activeChapter.id===chapters.length}
function moveChapter(direction){const next=activeChapter.id+direction;if(next>=1&&next<=chapters.length)openChapter(next,activeLanguage)}
function changeTextSize(delta){const size=Math.min(1.8,Math.max(.9,(state.textSize||1.18)+delta));saveState({textSize:Number(size.toFixed(2))});const list=$('scriptPanel').querySelector('.verse-list');if(list)list.style.setProperty('--script-size',`${size}rem`)}
function exportState(){const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='siva-gita-reading-backup.json';a.click();URL.revokeObjectURL(url)}
async function importState(event){const file=event.target.files?.[0];if(!file)return;try{const imported=JSON.parse(await file.text());if(!imported||typeof imported!=='object'||Array.isArray(imported))throw new Error('Invalid backup format');const chapter=Number(imported.lastChapter);if(imported.lastChapter!==undefined&&(!Number.isInteger(chapter)||chapter<1||chapter>16))throw new Error('Invalid chapter number');localStorage.setItem(STATE_KEY,JSON.stringify(imported));Object.assign(state,imported);if(chapter)await openChapter(chapter,imported.language||'ta');}catch(error){alert(`Could not restore backup: ${error.message}`)}finally{event.target.value=''}}
init();
