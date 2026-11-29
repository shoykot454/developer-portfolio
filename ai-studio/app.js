/* =========================================================
   AI Studio — সম্পূর্ণ ক্লায়েন্ট-সাইড, Google Gemini API ব্যবহার করে।
   API key শুধু ব্রাউজারের localStorage-এ থাকে।
   ========================================================= */
'use strict';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_MODELS = {
  text: 'gemini-2.5-flash',
  imagen: 'imagen-4.0-generate-001',
  image: 'gemini-2.5-flash-image',
  video: 'veo-3.1-fast-generate-preview',
  tts: 'gemini-2.5-flash-preview-tts',
};
const MAX_INLINE_MB = 18;
const LANGS = ['বাংলা (Bangla)', 'English', 'हिन्दी (Hindi)', 'اردو (Urdu)', 'العربية (Arabic)', 'Español', 'Français', 'Deutsch', '中文', '日本語', '한국어', 'Русский', 'Português', 'Türkçe', 'Bahasa Indonesia', 'Italiano'];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------------- storage (safe) ---------------- */
const store = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
};
let apiKey = store.get('aistudio.key', '');
let models = { ...DEFAULT_MODELS, ...store.get('aistudio.models', {}) };

/* ---- ফ্রি সার্ভিস (key ছাড়া) ---- */
const DEFAULT_FREE_SPACE = 'zerogpu-aoti/wan2-2-fp8da-aoti-faster';
const GRADIO_CLIENT = 'https://cdn.jsdelivr.net/npm/@gradio/client@1.15.1/dist/index.min.js';
const TESSERACT = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/legacy/build/pdf.min.js';
const PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/legacy/build/pdf.worker.min.js';
const FREE_TEXT_LIMIT = 14000; // Pollinations ফ্রি API: প্রতি অনুরোধে ~১৬,০০০ অক্ষর
let hfToken = store.get('aistudio.hftoken', '');
let freeSpace = store.get('aistudio.freespace', DEFAULT_FREE_SPACE);

/* ---------------- UI helpers ---------------- */
let toastTimer;
function toast(msg, type = '') {
  const t = $('#toast');
  t.textContent = msg; t.className = `toast show ${type}`;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 4500);
}
function md(text) {
  const html = window.marked ? marked.parse(text || '') : (text || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/\n/g, '<br>');
  return window.DOMPurify ? DOMPurify.sanitize(html) : html;
}
async function busy(btn, fn) {
  const label = btn.innerHTML;
  btn.disabled = true; btn.innerHTML = '<span class="spinner" style="width:16px;height:16px;border-width:2px"></span> কাজ চলছে...';
  try { return await fn(); }
  catch (e) { console.error(e); toast('⚠️ ' + friendlyError(e), 'err'); }
  finally { btn.disabled = false; btn.innerHTML = label; }
}
function friendlyError(e) {
  const m = String(e?.message || e);
  if (/API key not valid|API_KEY_INVALID/i.test(m)) return 'API key সঠিক নয়। সেটিংস থেকে আবার দাও।';
  if (/quota|RESOURCE_EXHAUSTED|429/i.test(m)) return 'লিমিট শেষ (quota)। কিছুক্ষণ পরে চেষ্টা করো বা billing চালু করো। ' + m;
  if (/billing|paid|only available on paid/i.test(m)) return 'এই মডেলের জন্য Google Cloud billing চালু থাকতে হবে। ' + m;
  if (/not found|is not supported|NOT_FOUND/i.test(m)) return 'মডেলটা পাওয়া যায়নি — সেটিংসে মডেলের নাম ঠিক করো। ' + m;
  if (/Failed to fetch|NetworkError/i.test(m)) return 'নেটওয়ার্ক সমস্যা। ইন্টারনেট চেক করো।';
  return m;
}
function needKey() {
  if (apiKey) return false;
  toast('এই কাজের জন্য Gemini API key লাগবে — সেটিংসে দাও।', 'err');
  showView('settings');
  return true;
}
function resultActions(container, getText) {
  const bar = document.createElement('div');
  bar.className = 'result-actions';
  bar.innerHTML = '<button class="btn ghost small">📋 কপি</button><button class="btn ghost small">⬇️ ডাউনলোড (.txt)</button>';
  const [copyBtn, dlBtn] = bar.children;
  copyBtn.onclick = async () => { try { await navigator.clipboard.writeText(getText()); toast('কপি হয়েছে ✓', 'ok'); } catch { toast('কপি করা যায়নি', 'err'); } };
  dlBtn.onclick = () => download(new Blob([getText()], { type: 'text/plain;charset=utf-8' }), 'ai-studio.txt');
  container.appendChild(bar);
}
function showText(el, text) {
  el.innerHTML = md(text);
  resultActions(el, () => text);
}
function download(blobOrUrl, name) {
  const a = document.createElement('a');
  a.href = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
function fileToBase64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
}
function checkSize(file) {
  if (file.size > MAX_INLINE_MB * 1024 * 1024) {
    throw new Error(`ফাইলটা অনেক বড় (${(file.size / 1048576).toFixed(1)} MB)। সর্বোচ্চ ${MAX_INLINE_MB} MB দাও — দরকার হলে ভিডিও কেটে ছোট করো।`);
  }
}
function guessMime(file) {
  if (file.type) return file.type;
  const ext = file.name.split('.').pop().toLowerCase();
  return { pdf: 'application/pdf', txt: 'text/plain', md: 'text/plain', csv: 'text/csv', html: 'text/html', mp4: 'video/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4' }[ext] || 'application/octet-stream';
}
async function filePart(file) {
  checkSize(file);
  return { inline_data: { mime_type: guessMime(file), data: await fileToBase64(file) } };
}
function langOf(sel) { return $(sel).value; }

/* ---------------- Gemini API ---------------- */
async function api(path, body, method = 'POST') {
  const r = await fetch(`${BASE}/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || `HTTP ${r.status}`);
  return j;
}
function textOf(res) {
  const c = res.candidates?.[0];
  const t = (c?.content?.parts || []).filter(p => p.text).map(p => p.text).join('');
  if (!t && c?.finishReason && c.finishReason !== 'STOP') throw new Error('উত্তর আটকে গেছে: ' + c.finishReason);
  if (!t && res.promptFeedback?.blockReason) throw new Error('প্রম্পট ব্লক হয়েছে: ' + res.promptFeedback.blockReason);
  return t;
}
async function generate(parts, { system, json, model = models.text } = {}) {
  const body = { contents: [{ role: 'user', parts }] };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  if (json) body.generationConfig = { responseMimeType: 'application/json' };
  return textOf(await api(`models/${model}:generateContent`, body));
}

/* =========================================================
   ফ্রি মোড — Pollinations (টেক্সট/ইমেজ), Hugging Face (ভিডিও),
   আর ব্রাউজারের ভেতরেই চলা টুল (OCR, PDF, ভয়েস)
   ========================================================= */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const BUSY_CODES = [402, 429, 500, 502, 503, 504];

/* ব্যস্ত থাকলে নিজে থেকে কয়েকবার আবার চেষ্টা করে */
async function fetchRetry(url, opts = {}, { tries = 5, onWait } = {}) {
  for (let i = 1; ; i++) {
    let r;
    try { r = await fetch(url, opts); } catch (e) { if (i >= tries) throw e; r = null; }
    if (r && !BUSY_CODES.includes(r.status)) return r;
    if (i >= tries) return r;
    const wait = Math.min(30, +(r?.headers.get('Retry-After')) || 10 + i * 3);
    onWait?.(wait, i);
    await sleep(wait * 1000);
  }
}

async function freeText(messages, onWait) {
  const size = messages.reduce((n, m) => n + String(m.content).length, 0);
  if (size > FREE_TEXT_LIMIT) throw new Error(`ফ্রি মোডে একবারে সর্বোচ্চ ~${FREE_TEXT_LIMIT.toLocaleString('bn-BD')} অক্ষর পাঠানো যায়। লেখা ছোট করো, অথবা Gemini key দাও।`);
  const r = await fetchRetry('https://text.pollinations.ai/openai', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'openai-fast', messages }),
  }, { onWait: s => onWait?.(`ফ্রি সার্ভার ব্যস্ত, ${s} সেকেন্ড পরে আবার চেষ্টা করছি...`) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message ? 'ফ্রি সার্ভিস: ' + j.error.message : 'ফ্রি টেক্সট সার্ভিস এখন সাড়া দিচ্ছে না। একটু পরে চেষ্টা করো।');
  return j.choices?.[0]?.message?.content || '';
}
/* Text tasks: Gemini if key, otherwise free */
async function askText(prompt, system) {
  if (apiKey) return generate([{ text: prompt }], { system });
  return freeText([...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: prompt }], m => toast(m));
}
/* বড় লেখা ফ্রি মোডে: টুকরো করে আলাদা সারাংশ, তারপর সব মিলিয়ে চূড়ান্ত সারাংশ */
async function freeLongTask(instruction, text, onStatus) {
  const room = FREE_TEXT_LIMIT - instruction.length - 300;
  if (text.length <= room) return freeText([{ role: 'user', content: `${instruction}\n\n---\n${text}` }], onStatus);
  const chunks = [];
  for (let i = 0; i < text.length; i += room - 1000) chunks.push(text.slice(i, i + room - 1000));
  if (chunks.length > 12) throw new Error('লেখাটা ফ্রি মোডের জন্য অনেক বড়। প্রথম অংশ দাও, অথবা Gemini key ব্যবহার করো।');
  const notes = [];
  for (let i = 0; i < chunks.length; i++) {
    onStatus?.(`বড় লেখা — অংশ ${i + 1}/${chunks.length} পড়া হচ্ছে...`);
    notes.push(await freeText([{ role: 'user', content: `Extract the key points of this part (part ${i + 1} of ${chunks.length}) as concise bullet notes in English:\n\n${chunks[i]}` }], onStatus));
  }
  onStatus?.('সব অংশ মিলিয়ে চূড়ান্ত সারাংশ লেখা হচ্ছে...');
  return freeText([{ role: 'user', content: `${instruction}\n\nThe content was long, so here are notes from each part in order:\n\n${notes.join('\n\n').slice(0, room)}` }], onStatus);
}

/* ফ্রি ইমেজ (Pollinations) → Blob */
async function freeImage(prompt, ratio = '1:1', onWait) {
  const [w, h] = RATIO_PX[ratio] || RATIO_PX['1:1'];
  const seed = Math.floor(Math.random() * 1e9);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.slice(0, 1500))}?width=${w}&height=${h}&seed=${seed}&nologo=true`;
  const r = await fetchRetry(url, {}, { tries: 6, onWait: s => onWait?.(`ফ্রি ইমেজ সার্ভার ব্যস্ত, ${s} সেকেন্ড পরে আবার চেষ্টা করছি...`) });
  if (!r.ok) throw new Error('ফ্রি ইমেজ সার্ভিস এখন খুব ব্যস্ত। এক মিনিট পরে আবার চেষ্টা করো।');
  return r.blob();
}

/* ফ্রি ভিডিও (Hugging Face Space — Wan 2.2 ছবি থেকে ভিডিও) */
let gradioMod = null;
async function freeVideo(imageBlob, prompt, statusEl, seconds = 3.5) {
  statusEl.textContent = 'ফ্রি ভিডিও সার্ভারের সাথে সংযোগ হচ্ছে...';
  gradioMod ||= await import(GRADIO_CLIENT);
  const opts = { events: ['data', 'status'] };
  if (hfToken) opts.hf_token = hfToken;
  const client = await gradioMod.Client.connect(freeSpace, opts);
  const job = client.submit('/generate_video', { input_image: imageBlob, prompt, steps: 6, duration_seconds: seconds, randomize_seed: true });
  const start = Date.now();
  for await (const m of job) {
    if (m.type === 'status') {
      const msg = `${m.title || ''} ${m.message || ''}`;
      if (/quota/i.test(msg)) {
        throw new Error(hfToken
          ? 'আজকের ফ্রি GPU কোটা শেষ। কাল আবার চেষ্টা করো, অথবা Gemini key দিয়ে Veo ব্যবহার করো।'
          : 'ফ্রি GPU কোটা শেষ। সেটিংসে একটা ফ্রি Hugging Face টোকেন দিলে আরও ভিডিও বানানো যাবে।');
      }
      if (m.stage === 'error') throw new Error('ফ্রি ভিডিও সার্ভার এরর দিয়েছে' + (m.message ? ': ' + m.message : '। একটু পরে আবার চেষ্টা করো।'));
      const sec = Math.round((Date.now() - start) / 1000);
      if (m.stage === 'pending' && m.position > 0) statusEl.textContent = `লাইনে অপেক্ষা: সামনে ${m.position} জন... (${sec}s)`;
      else statusEl.textContent = `🎬 ফ্রি সার্ভারে ভিডিও তৈরি হচ্ছে... ${sec}s (সাধারণত ১–৩ মিনিট)`;
    }
    if (m.type === 'data') {
      const v = m.data?.[0];
      const url = v?.video?.url || v?.url || (typeof v === 'string' ? v : null);
      if (!url) throw new Error('ভিডিও আসেনি। আবার চেষ্টা করো।');
      statusEl.textContent = 'ভিডিও ডাউনলোড হচ্ছে...';
      try { return { url: URL.createObjectURL(await (await fetch(url)).blob()) }; }
      catch { return { url, external: true }; }
    }
  }
  throw new Error('ফ্রি ভিডিও সার্ভার থেকে কোনো উত্তর আসেনি।');
}

/* ব্রাউজারে স্ক্রিপ্ট লোড (OCR, PDF) */
const loaded = {};
function loadScript(src) {
  return loaded[src] ||= new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = res;
    s.onerror = () => { delete loaded[src]; rej(new Error('লাইব্রেরি লোড হয়নি — ইন্টারনেট চেক করো।')); };
    document.head.appendChild(s);
  });
}
async function pdfToText(file, onStatus) {
  await loadScript(PDFJS);
  pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  let out = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    onStatus?.(`PDF পড়া হচ্ছে: পাতা ${i}/${pdf.numPages}`);
    const c = await (await pdf.getPage(i)).getTextContent();
    out += c.items.map(it => it.str).join(' ') + '\n\n';
  }
  if (!out.trim()) throw new Error('এই PDF-এ পড়ার মতো লেখা নেই (হয়তো স্ক্যান করা ছবি)। Gemini key দিয়ে চেষ্টা করো।');
  return out;
}
async function ocrImage(file, onStatus) {
  await loadScript(TESSERACT);
  const { data } = await Tesseract.recognize(file, 'ben+eng', {
    logger: m => m.status && onStatus?.(`OCR: ${m.status} ${m.progress ? Math.round(m.progress * 100) + '%' : ''}`),
  });
  return data.text.trim() || '(কোনো লেখা পাওয়া যায়নি)';
}
/* বাটনের পাশে স্ট্যাটাস দেখানো */
function statusFor(btn) {
  const panel = btn.closest('.panel') || btn.parentElement;
  let el = panel.querySelector(':scope > .live-status');
  if (!el) { el = document.createElement('div'); el.className = 'hint live-status'; panel.appendChild(el); }
  el.hidden = false;
  return { set: t => { el.textContent = t; }, done: () => { el.hidden = true; } };
}

/* ---------------- navigation ---------------- */
function showView(name) {
  $$('.view').forEach(v => v.classList.toggle('active', v.id === `view-${name}`));
  $$('.nav-item[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  const btn = $(`.nav-item[data-view="${name}"]`);
  $('#viewTitle').textContent = btn ? btn.textContent.trim() : 'AI Studio';
  $('#sidebar').classList.remove('open'); $('#overlay').classList.remove('show');
  try { history.replaceState(null, '', `#${name}`); } catch { /* ignore */ }
  window.scrollTo(0, 0);
}
$$('[data-view]').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));
$$('[data-goto]').forEach(b => b.addEventListener('click', () => showView(b.dataset.goto)));
$('#menuBtn').onclick = () => { $('#sidebar').classList.add('open'); $('#overlay').classList.add('show'); };
$('#overlay').onclick = () => { $('#sidebar').classList.remove('open'); $('#overlay').classList.remove('show'); };

/* theme */
function applyTheme(t) { document.documentElement.dataset.theme = t; store.set('aistudio.theme', t); }
applyTheme(store.get('aistudio.theme', 'dark'));
$('#themeBtn').onclick = () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

/* language selects */
$$('.lang-select').forEach(s => {
  s.innerHTML = LANGS.map(l => `<option>${l}</option>`).join('');
  if (s.dataset.default) s.value = s.dataset.default;
});

/* drag & drop + previews */
function wireDrop(dropEl, input, onFile) {
  if (!dropEl) return;
  ['dragenter', 'dragover'].forEach(e => dropEl.addEventListener(e, ev => { ev.preventDefault(); dropEl.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(e => dropEl.addEventListener(e, ev => { ev.preventDefault(); dropEl.classList.remove('drag'); }));
  dropEl.addEventListener('drop', ev => {
    const f = ev.dataTransfer.files[0];
    if (f) { const dt = new DataTransfer(); dt.items.add(f); input.files = dt.files; onFile(f); }
  });
  input.addEventListener('change', () => input.files[0] && onFile(input.files[0]));
}
function imagePreview(img) {
  return f => { img.src = URL.createObjectURL(f); img.hidden = false; img.previousElementSibling.hidden = true; };
}

/* ---------------- settings ---------------- */
function refreshKeyStatus() {
  const s = $('#keyStatus');
  s.textContent = apiKey ? '● Gemini সংযুক্ত' : '● ফ্রি মোড';
  s.classList.toggle('ok', !!apiKey);
  s.classList.toggle('free', !apiKey);
  $('#homeNotice').hidden = !!apiKey;
  // key না থাকলে ফ্রি ইঞ্জিনগুলো ডিফল্ট
  const pick = (sel, paid, free) => { const el = $(sel); if (el && (el.value === paid || el.value === free)) el.value = apiKey ? paid : free; };
  pick('#imgEngine', 'imagen', 'free');
  pick('#vidEngine', 'veo', 'free');
  pick('#rmEngine', 'veo', 'free');
  pick('#ttsEngine', 'gemini', 'browser');
  $$('[data-engine-sel]').forEach(el => el.dispatchEvent(new Event('change')));
  if (typeof fillVoices === 'function') fillVoices();
}
$('#hfToken').value = hfToken;
$('#freeSpace').value = freeSpace;
$('#saveHf').onclick = () => {
  hfToken = $('#hfToken').value.trim(); store.set('aistudio.hftoken', hfToken);
  freeSpace = $('#freeSpace').value.trim() || DEFAULT_FREE_SPACE; store.set('aistudio.freespace', freeSpace); $('#freeSpace').value = freeSpace;
  toast('Hugging Face সেটিং সেভ হয়েছে ✓', 'ok');
};
function fillModels() {
  $('#mText').value = models.text; $('#mImagen').value = models.imagen; $('#mImage').value = models.image;
  $('#mVideo').value = models.video; $('#mTts').value = models.tts;
}
$('#apiKey').value = apiKey;
fillModels(); refreshKeyStatus();
$('#saveKey').onclick = () => {
  apiKey = $('#apiKey').value.trim(); store.set('aistudio.key', apiKey); refreshKeyStatus();
  toast(apiKey ? 'API key সেভ হয়েছে ✓' : 'API key মুছে ফেলা হয়েছে', 'ok');
};
$('#testKey').onclick = e => busy(e.currentTarget, async () => {
  apiKey = $('#apiKey').value.trim();
  if (!apiKey) return toast('আগে key দাও', 'err');
  const t = await generate([{ text: 'Reply with exactly: OK' }]);
  store.set('aistudio.key', apiKey); refreshKeyStatus();
  toast('✓ key কাজ করছে! (' + t.trim().slice(0, 20) + ')', 'ok');
});
$('#saveModels').onclick = () => {
  models = { text: $('#mText').value.trim() || DEFAULT_MODELS.text, imagen: $('#mImagen').value.trim() || DEFAULT_MODELS.imagen, image: $('#mImage').value.trim() || DEFAULT_MODELS.image, video: $('#mVideo').value.trim() || DEFAULT_MODELS.video, tts: $('#mTts').value.trim() || DEFAULT_MODELS.tts };
  store.set('aistudio.models', models); fillModels(); toast('মডেল সেভ হয়েছে ✓', 'ok');
};
$('#resetModels').onclick = () => { models = { ...DEFAULT_MODELS }; store.set('aistudio.models', {}); fillModels(); toast('ডিফল্ট মডেল ফেরানো হয়েছে', 'ok'); };

/* =========================================================
   CHAT
   ========================================================= */
const CHAT_SYSTEM = 'You are a friendly, helpful AI assistant on "AI Studio". Reply in the same language the user writes in (Bangla if they write Bangla). Use Markdown formatting when helpful.';
let chatHistory = [];          // Gemini format: {role, parts}
let chatAttach = null;         // File
const chatLog = $('#chatLog');

function addMsg(role, html) {
  const d = document.createElement('div');
  d.className = `msg ${role}`; d.innerHTML = `<div class="bubble">${html}</div>`;
  chatLog.appendChild(d); chatLog.scrollTop = chatLog.scrollHeight;
  return d.firstChild;
}
$('#chatFile').onchange = e => { chatAttach = e.target.files[0] || null; $('#chatAttachName').textContent = chatAttach ? '📎 ' + chatAttach.name : ''; };
$('#chatText').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chatForm').requestSubmit(); } });
$('#chatText').addEventListener('input', e => { e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 200) + 'px'; });
$('#chatClear').onclick = () => { chatHistory = []; chatLog.innerHTML = ''; addMsg('ai', 'চ্যাট নতুন করে শুরু হলো। কী জানতে চাও?'); };

$('#chatForm').onsubmit = async e => {
  e.preventDefault();
  const text = $('#chatText').value.trim();
  if (!text && !chatAttach) return;
  const btn = $('#chatSend');
  const parts = [];
  let userHtml = '';
  if (chatAttach) {
    if (!apiKey) return needKey();
    try { parts.push(await filePart(chatAttach)); } catch (err) { return toast('⚠️ ' + friendlyError(err), 'err'); }
    userHtml += `<img src="${URL.createObjectURL(chatAttach)}" alt="">`;
  }
  if (text) parts.push({ text });
  userHtml += md(text);
  addMsg('user', userHtml);
  $('#chatText').value = ''; $('#chatText').style.height = 'auto';
  chatAttach = null; $('#chatFile').value = ''; $('#chatAttachName').textContent = '';
  chatHistory.push({ role: 'user', parts });

  const bubble = addMsg('ai', '<span class="spinner" style="display:inline-block;width:16px;height:16px;border-width:2px"></span>');
  btn.disabled = true;
  try {
    let full = '';
    if (apiKey) {
      full = await streamChat(t => { bubble.innerHTML = md(t); chatLog.scrollTop = chatLog.scrollHeight; });
    } else {
      const msgs = [{ role: 'system', content: CHAT_SYSTEM }, ...chatHistory.map(m => ({ role: m.role === 'model' ? 'assistant' : 'user', content: m.parts.map(p => p.text || '').join('') }))];
      full = await freeText(msgs);
      bubble.innerHTML = md(full);
    }
    chatHistory.push({ role: 'model', parts: [{ text: full }] });
  } catch (err) {
    chatHistory.pop();
    bubble.innerHTML = '⚠️ ' + md(friendlyError(err));
  } finally { btn.disabled = false; chatLog.scrollTop = chatLog.scrollHeight; }
};

async function streamChat(onUpdate) {
  const r = await fetch(`${BASE}/models/${models.text}:streamGenerateContent?alt=sse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({ contents: chatHistory, systemInstruction: { parts: [{ text: CHAT_SYSTEM }] } }),
  });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error?.message || `HTTP ${r.status}`); }
  const reader = r.body.getReader(); const dec = new TextDecoder();
  let buf = '', full = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split('\n'); buf = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      try {
        const j = JSON.parse(line.slice(5));
        const t = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
        if (t) { full += t; onUpdate(full); }
      } catch { /* partial line */ }
    }
  }
  if (!full) throw new Error('কোনো উত্তর আসেনি। আবার চেষ্টা করো।');
  return full;
}

/* =========================================================
   IMAGE GENERATION
   ========================================================= */
let imgStyle = '';
$$('#imgStyles .chip').forEach(c => c.onclick = () => {
  $$('#imgStyles .chip').forEach(x => x.classList.remove('active')); c.classList.add('active'); imgStyle = c.dataset.style;
});
const RATIO_PX = { '1:1': [1024, 1024], '16:9': [1280, 720], '9:16': [720, 1280], '4:3': [1024, 768], '3:4': [768, 1024] };

function addImageCard(gallery, src, name = 'ai-image.png') {
  const fig = document.createElement('figure');
  fig.innerHTML = `<img src="${src}" alt="AI ছবি"><figcaption><button class="btn ghost">⬇️ ডাউনলোড</button><button class="btn ghost">🪄 এডিট</button><button class="btn ghost">🎬 ভিডিও</button></figcaption>`;
  const [dl, ed, vd] = fig.querySelectorAll('button');
  dl.onclick = async () => {
    try { const b = await (await fetch(src)).blob(); download(b, name); } catch { window.open(src, '_blank'); }
  };
  ed.onclick = () => sendImageTo(src, '#editFile', '#editPreview', 'imgedit');
  vd.onclick = () => sendImageTo(src, '#vidImage', '#vidImgPreview', 'video');
  gallery.prepend(fig);
  return fig;
}
async function sendImageTo(src, inputSel, previewSel, view) {
  try {
    const blob = await (await fetch(src)).blob();
    const file = new File([blob], 'image.png', { type: blob.type || 'image/png' });
    const dt = new DataTransfer(); dt.items.add(file); $(inputSel).files = dt.files;
    imagePreview($(previewSel))(file);
    showView(view);
  } catch { toast('ছবিটা পাঠানো যায়নি — ডাউনলোড করে আবার আপলোড করো', 'err'); }
}

$('#imgEnhance').onclick = e => busy(e.currentTarget, async () => {
  const p = $('#imgPrompt').value.trim(); if (!p) return toast('আগে কিছু লেখো', 'err');
  const t = await askText(`Rewrite this into one rich, detailed English prompt for an AI image generator (subject, setting, style, lighting, camera, colors, mood). Output ONLY the prompt, no quotes.\n\nIdea: ${p}`);
  $('#imgPrompt').value = t.trim();
});

$('#imgGo').onclick = e => busy(e.currentTarget, async () => {
  const base = $('#imgPrompt').value.trim(); if (!base) return toast('কী ছবি চাও লেখো', 'err');
  const prompt = imgStyle ? `${base}, ${imgStyle}` : base;
  const ratio = $('#imgRatio').value, n = +$('#imgCount').value, engine = $('#imgEngine').value;
  const gal = $('#imgOut');

  if (engine === 'free') {
    // ফ্রি সার্ভার একসাথে একটাই অনুরোধ নেয়, তাই একটা একটা করে
    const st = statusFor($('#imgGo'));
    try {
      for (let i = 0; i < n; i++) {
        st.set(`ছবি ${i + 1}/${n} তৈরি হচ্ছে (ফ্রি সার্ভার)...`);
        const blob = await freeImage(prompt, ratio, st.set);
        addImageCard(gal, URL.createObjectURL(blob), `ai-image-${i + 1}.jpg`);
      }
    } finally { st.done(); }
    toast('ছবি তৈরি হয়েছে ✓', 'ok');
    return;
  }
  if (needKey()) return;

  if (engine === 'imagen') {
    const res = await api(`models/${models.imagen}:predict`, { instances: [{ prompt }], parameters: { sampleCount: n, aspectRatio: ratio } });
    const preds = res.predictions || [];
    if (!preds.length) throw new Error('কোনো ছবি আসেনি (হয়তো সেফটি ফিল্টারে আটকেছে)। প্রম্পট বদলে দেখো।');
    preds.forEach(p => addImageCard(gal, `data:${p.mimeType || 'image/png'};base64,${p.bytesBase64Encoded}`));
  } else {
    const calls = Array.from({ length: n }, () => geminiImage([{ text: `Generate an image: ${prompt}` }], ratio));
    const results = await Promise.allSettled(calls);
    let ok = 0;
    results.forEach(r => { if (r.status === 'fulfilled') r.value.forEach(src => { addImageCard(gal, src); ok++; }); });
    if (!ok) throw (results.find(r => r.status === 'rejected')?.reason || new Error('কোনো ছবি আসেনি।'));
  }
  toast('ছবি তৈরি হয়েছে ✓', 'ok');
});

async function geminiImage(parts, aspectRatio) {
  const generationConfig = { responseModalities: ['TEXT', 'IMAGE'] };
  if (aspectRatio) generationConfig.imageConfig = { aspectRatio };
  const res = await api(`models/${models.image}:generateContent`, { contents: [{ role: 'user', parts }], generationConfig });
  const imgs = (res.candidates?.[0]?.content?.parts || []).filter(p => p.inlineData || p.inline_data).map(p => {
    const d = p.inlineData || p.inline_data;
    return `data:${d.mimeType || d.mime_type};base64,${d.data}`;
  });
  if (!imgs.length) throw new Error(textOf(res) || 'কোনো ছবি আসেনি। প্রম্পট বদলে দেখো।');
  return imgs;
}

/* =========================================================
   IMAGE EDIT
   ========================================================= */
wireDrop($('#editDrop'), $('#editFile'), imagePreview($('#editPreview')));
$$('#editQuick .chip').forEach(c => c.onclick = () => { $('#editPrompt').value = c.dataset.q; });
$('#editGo').onclick = e => busy(e.currentTarget, async () => {
  if (needKey()) return;
  const f = $('#editFile').files[0]; if (!f) return toast('আগে ছবি দাও', 'err');
  const p = $('#editPrompt').value.trim(); if (!p) return toast('কী বদলাবে লেখো', 'err');
  const imgs = await geminiImage([await filePart(f), { text: p }]);
  imgs.forEach(src => addImageCard($('#editOut'), src, 'edited.png'));
  toast('এডিট হয়েছে ✓', 'ok');
});

/* =========================================================
   VIDEO (Veo) — shared
   ========================================================= */
async function veoGenerate({ prompt, image, aspectRatio, negativePrompt }, statusEl) {
  const instance = { prompt };
  if (image) instance.image = { bytesBase64Encoded: image.data, mimeType: image.mime };
  const parameters = { aspectRatio };
  if (negativePrompt) parameters.negativePrompt = negativePrompt;

  statusEl.textContent = 'ভিডিও তৈরির অনুরোধ পাঠানো হচ্ছে...';
  let op = await api(`models/${models.video}:predictLongRunning`, { instances: [instance], parameters });
  const start = Date.now();
  while (!op.done) {
    const sec = Math.round((Date.now() - start) / 1000);
    statusEl.textContent = `🎬 ভিডিও তৈরি হচ্ছে... ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} (সাধারণত ১–৬ মিনিট লাগে, পেজটা খোলা রাখো)`;
    if (sec > 900) throw new Error('অনেক সময় লেগে যাচ্ছে। পরে আবার চেষ্টা করো।');
    await new Promise(r => setTimeout(r, 10000));
    op = await api(op.name, null, 'GET');
  }
  if (op.error) throw new Error(op.error.message);
  const resp = op.response?.generateVideoResponse || op.response || {};
  const sample = (resp.generatedSamples || resp.generatedVideos || [])[0];
  const uri = sample?.video?.uri;
  if (!uri) {
    const why = resp.raiMediaFilteredReasons?.join(', ');
    throw new Error('ভিডিও আসেনি' + (why ? ': ' + why : ' (সেফটি ফিল্টারে আটকে থাকতে পারে)। প্রম্পট বদলে দেখো।'));
  }
  statusEl.textContent = 'ভিডিও ডাউনলোড হচ্ছে...';
  try {
    const r = await fetch(uri, { headers: { 'x-goog-api-key': apiKey } });
    if (!r.ok) throw new Error();
    return { url: URL.createObjectURL(await r.blob()) };
  } catch {
    // Fallback: direct link (key appended so the browser can open it)
    return { url: uri + (uri.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(apiKey), external: true };
  }
}
function showVideo(container, { url, external }, name) {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-bottom:16px';
  if (external) {
    wrap.innerHTML = `<p>ভিডিও তৈরি হয়েছে! <a href="${url}" target="_blank" rel="noopener">এখানে ক্লিক করে খোলো / ডাউনলোড করো</a></p>`;
  } else {
    wrap.innerHTML = `<video src="${url}" controls autoplay loop playsinline></video><button class="btn ghost">⬇️ ভিডিও ডাউনলোড</button>`;
    wrap.querySelector('button').onclick = () => download(url, name);
  }
  container.prepend(wrap);
}

/* VIDEO GEN view */
wireDrop($('#vidDrop'), $('#vidImage'), imagePreview($('#vidImgPreview')));
$('#vidEnhance').onclick = e => busy(e.currentTarget, async () => {
  const p = $('#vidPrompt').value.trim(); if (!p) return toast('আগে কিছু লেখো', 'err');
  const t = await askText(`Rewrite this idea into one detailed English prompt for an AI video generator. Describe subject, action over time, setting, camera movement, lighting, style, mood and sound/ambience. If there is dialogue, keep it in its original language in quotes. Output ONLY the prompt.\n\nIdea: ${p}`);
  $('#vidPrompt').value = t.trim();
});
$('#vidEngine').onchange = () => {
  const free = $('#vidEngine').value === 'free';
  $('#vidHintVeo').hidden = free; $('#vidHintFree').hidden = !free; $('#vidNegWrap').hidden = free;
};
$('#vidGo').onclick = e => busy(e.currentTarget, async () => {
  const prompt = $('#vidPrompt').value.trim(); if (!prompt) return toast('কেমন ভিডিও চাও লেখো', 'err');
  const f = $('#vidImage').files[0];
  const status = $('#vidStatus');
  $('#vidProgress').hidden = false;
  try {
    let v;
    if ($('#vidEngine').value === 'free') {
      let img = f;
      if (!img) {
        // ফ্রি মডেল ছবি থেকে ভিডিও বানায় — তাই আগে প্রম্পট থেকে একটা ছবি বানিয়ে নিই
        status.textContent = '১/২: প্রম্পট থেকে শুরুর ছবি তৈরি হচ্ছে...';
        img = await freeImage(prompt, $('#vidRatio').value, t => { status.textContent = t; });
        addStartImage($('#vidOut'), img);
      }
      v = await freeVideo(img, prompt, status);
    } else {
      if (needKey()) return;
      const image = f ? { data: await fileToBase64(f), mime: f.type || 'image/png' } : null;
      v = await veoGenerate({ prompt, image, aspectRatio: $('#vidRatio').value, negativePrompt: $('#vidNeg').value.trim() }, status);
    }
    showVideo($('#vidOut'), v, 'ai-video.mp4');
    toast('ভিডিও তৈরি হয়েছে ✓', 'ok');
  } finally { $('#vidProgress').hidden = true; }
});
function addStartImage(container, blob) {
  const d = document.createElement('div');
  d.className = 'hint'; d.style.marginBottom = '12px';
  d.innerHTML = `শুরুর ছবি (এটাই নড়েচড়ে ভিডিও হবে):<br><img src="${URL.createObjectURL(blob)}" alt="" style="max-width:220px;border-radius:10px;margin-top:6px">`;
  container.prepend(d);
}

/* =========================================================
   VIDEO REMAKE
   ========================================================= */
const rmPreview = $('#rmPreview');
let rmStart = null; // ফ্রি মোডে শুরুর ছবি (Blob)
wireDrop($('#rmDrop'), $('#rmFile'), f => {
  rmPreview.src = URL.createObjectURL(f); rmPreview.hidden = false;
  $('#rmDrop span').textContent = '📼 ' + f.name + ' (বদলাতে আবার ক্লিক করো)';
  setStep(1);
});
function setStep(n) { ['#st1', '#st2', '#st3'].forEach((s, i) => $(s).classList.toggle('on', i < n)); }
$('#rmEngine').onchange = () => {
  const free = $('#rmEngine').value === 'free';
  $('#rmSceneWrap').hidden = !free; $('#rmHintFree').hidden = !free;
};

async function captureFrameBlob() {
  if (!rmPreview.videoWidth) await new Promise(r => rmPreview.addEventListener('loadeddata', r, { once: true }));
  // শুরুতে থাকলে মাঝখানের একটা ফ্রেম নিই (প্রথম ফ্রেম প্রায়ই কালো হয়)
  if (rmPreview.currentTime < 0.1 && rmPreview.duration > 1) {
    rmPreview.currentTime = Math.min(rmPreview.duration / 3, 3);
    await new Promise(r => rmPreview.addEventListener('seeked', r, { once: true }));
  }
  const c = document.createElement('canvas');
  c.width = rmPreview.videoWidth; c.height = rmPreview.videoHeight;
  c.getContext('2d').drawImage(rmPreview, 0, 0);
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
}
async function captureFrame() {
  const b = await captureFrameBlob();
  return b ? { data: await fileToBase64(b), mime: 'image/jpeg' } : null;
}
function parseJsonLoose(raw) {
  const m = String(raw).match(/\{[\s\S]*\}/);
  return JSON.parse(m ? m[0] : raw);
}
function showAnalysis(data) {
  $('#rmAnalysisText').innerHTML = md(`**সারাংশ:** ${data.summary_bn || ''}\n\n${data.breakdown_bn ? '#### দৃশ্য বিশ্লেষণ\n' + data.breakdown_bn + '\n\n' : ''}#### নতুন ভিডিওতে যা ভিন্ন হবে\n${data.changes_bn || ''}`);
  $('#rmPrompt').value = data.prompt || '';
  $('#rmAnalysis').hidden = false; $('#rmEmpty').hidden = true;
  setStep(2);
}

$('#rmAnalyze').onclick = e => busy(e.currentTarget, async () => {
  const f = $('#rmFile').files[0]; if (!f) return toast('আগে রেফারেন্স ভিডিও দাও', 'err');
  const style = $('#rmStyle').value, strength = $('#rmStrength').value, note = $('#rmNote').value.trim();
  const sameStyle = $('#rmStyle').selectedIndex === 0;

  if ($('#rmEngine').value === 'free') {
    const scene = $('#rmScene').value.trim();
    if (!scene) { $('#rmScene').focus(); return toast('ফ্রি মোডে AI ভিডিও দেখতে পারে না — "ভিডিওতে কী ঘটছে" ঘরে ১–২ লাইন লেখো', 'err'); }
    const st = statusFor($('#rmAnalyze'));
    try {
      st.set('রেফারেন্স ভিডিও থেকে ফ্রেম নেওয়া হচ্ছে...');
      const frame = await captureFrameBlob();
      const useFrame = sameStyle || $('#rmUseFrame').checked;
      st.set('AI নতুন ভিডিওর পরিকল্পনা লিখছে...');
      const raw = await freeText([{ role: 'user', content: `You are a video director. A user has a reference video. What happens in it (user's words, may be Bangla): "${scene}".
Plan a NEW, ORIGINAL short video (about 3-5 seconds) similar to it.
${useFrame
    ? `- IMPORTANT: the new video will be made by animating a still frame taken from the reference, so keep the SAME subject, characters and setting. Make it different through the action, motion and camera movement instead (${strength}).`
    : `- Visual style: ${style}\n- How different: ${strength}`}
- No logos, watermarks, brand names or real people's likeness.
${note ? '- User instructions: ' + note : ''}
Return ONLY JSON with keys:
{"summary_bn": "1-2 sentences in Bangla describing the reference", "changes_bn": "Markdown bullet list in Bangla of what will be different", "image_prompt": "English prompt for the FIRST FRAME image of the new video (subject, setting, style, lighting)", "prompt": "English prompt describing the motion and camera movement in the new video, 1-3 sentences"}` }], st.set);
      let data;
      try { data = parseJsonLoose(raw); } catch { data = { summary_bn: scene, changes_bn: '', image_prompt: scene + ', ' + style, prompt: raw.slice(0, 600) }; }
      if (useFrame) {
        rmStart = frame;
      } else {
        st.set('নতুন স্টাইলে শুরুর ছবি তৈরি হচ্ছে...');
        rmStart = await freeImage(`${data.image_prompt || scene}, ${style}`, $('#rmRatio').value, st.set);
      }
      showAnalysis(data);
      $('#rmStartImg').src = URL.createObjectURL(rmStart); $('#rmStartWrap').hidden = false;
    } finally { st.done(); }
    toast('পরিকল্পনা তৈরি ✓ এবার "রিমেক ভিডিও তৈরি করো" চাপো', 'ok');
    return;
  }

  if (needKey()) return;
  $('#rmStartWrap').hidden = true;
  const instruction = `You are an expert video director and AI video prompt engineer.
Watch this reference video carefully and analyze it. Then write a prompt to create a NEW, ORIGINAL video that is similar to it.

Requirements for the new video:
- Visual style: ${style}
- How different: ${strength}
- Do NOT copy any logos, watermarks, brand names, or the identity/likeness of real people from the reference. Use new original characters.
${note ? '- User instructions (follow these): ' + note : ''}
- The new video will be about 8 seconds long, so focus on the strongest moment / core idea of the reference.

Return JSON with exactly these keys:
{
 "summary_bn": "2-3 sentence summary of the reference video, in Bangla",
 "breakdown_bn": "Markdown bullet list in Bangla covering: scenes, characters, actions, camera movement & zoom, lighting, colors, mood, pacing, dialogue/audio, gestures & facial expressions",
 "changes_bn": "Markdown bullet list in Bangla of what will be different in the new version",
 "prompt": "One detailed English prompt for Google Veo describing the new video: subject, action over time, setting, camera movement, lighting, style, mood, sound/ambience. Keep any dialogue in quotes in its intended language."
}`;
  const raw = await generate([await filePart(f), { text: instruction }], { json: true });
  let data;
  try { data = parseJsonLoose(raw); } catch { data = { summary_bn: '', breakdown_bn: raw, changes_bn: '', prompt: raw }; }
  showAnalysis(data);
  toast('বিশ্লেষণ শেষ ✓ এবার প্রম্পট দেখে "রিমেক ভিডিও তৈরি করো" চাপো', 'ok');
});

$('#rmGo').onclick = e => busy(e.currentTarget, async () => {
  const prompt = $('#rmPrompt').value.trim(); if (!prompt) return toast('প্রম্পট খালি', 'err');
  $('#rmProgress').hidden = false;
  try {
    let v;
    if ($('#rmEngine').value === 'free') {
      if (!rmStart) return toast('আগে ধাপ ১ (বিশ্লেষণ) চালাও', 'err');
      v = await freeVideo(rmStart, prompt, $('#rmStatus'));
    } else {
      if (needKey()) return;
      let image = null;
      if ($('#rmUseFrame').checked) {
        image = await captureFrame();
        if (!image) toast('ফ্রেম নেওয়া যায়নি — শুধু প্রম্পট দিয়ে তৈরি হচ্ছে');
      }
      v = await veoGenerate({ prompt, image, aspectRatio: $('#rmRatio').value, negativePrompt: 'watermark, logo, text overlay, low quality' }, $('#rmStatus'));
    }
    showVideo($('#rmOut'), v, 'remake-video.mp4');
    setStep(3);
    toast('রিমেক ভিডিও তৈরি হয়েছে ✓', 'ok');
  } finally { $('#rmProgress').hidden = true; }
});

/* =========================================================
   SUMMARY
   ========================================================= */
let sumTab = 'text';
$$('#sumTabs .tab').forEach(t => t.onclick = () => {
  sumTab = t.dataset.tab;
  $$('#sumTabs .tab').forEach(x => x.classList.toggle('active', x === t));
  $$('#view-summary [data-pane]').forEach(p => { p.hidden = p.dataset.pane !== sumTab; });
});
$('#sumFile').onchange = e => { $('#sumFileName').textContent = '📄 ' + (e.target.files[0]?.name || 'ফাইল বেছে নাও'); };
$('#sumMedia').onchange = e => { $('#sumMediaName').textContent = '🎞️ ' + (e.target.files[0]?.name || 'ফাইল বেছে নাও'); };

$('#sumGo').onclick = e => busy(e.currentTarget, async () => {
  const instr = `Summarize the following content as ${$('#sumMode').value}. Write the answer in ${langOf('#sumLang')}. Use Markdown.`;
  const st = statusFor($('#sumGo'));
  try {
    let text = null;
    if (sumTab === 'text') {
      text = $('#sumText').value.trim(); if (!text) return toast('লেখা পেস্ট করো', 'err');
    } else {
      const f = (sumTab === 'file' ? $('#sumFile') : $('#sumMedia')).files[0];
      if (!f) return toast('ফাইল বেছে নাও', 'err');
      const mime = guessMime(f);
      if (apiKey) {
        const part = /^text\//.test(mime) ? { text: await f.text() } : await filePart(f);
        return showText($('#sumOut'), await generate([part, { text: instr }]));
      }
      if (sumTab === 'media') return toast('ভিডিও/অডিও সামারির জন্য Gemini key লাগবে। ফ্রি মোডে লেখা বা PDF দাও।', 'err');
      text = mime === 'application/pdf' ? await pdfToText(f, st.set) : await f.text();
    }
    const out = apiKey ? await generate([{ text: `${instr}\n\n---\n${text}` }]) : await freeLongTask(instr, text, st.set);
    showText($('#sumOut'), out);
  } finally { st.done(); }
});

/* =========================================================
   WRITER
   ========================================================= */
$('#wrGo').onclick = e => busy(e.currentTarget, async () => {
  const topic = $('#wrTopic').value.trim(); if (!topic) return toast('বিষয় লেখো', 'err');
  const out = await askText(
    `Write ${$('#wrType').value}.\nTopic/details: ${topic}\nTone: ${$('#wrTone').value}\nLength: ${$('#wrLen').value}\nLanguage: ${langOf('#wrLang')} (if the type is "AI prompt", write the prompt in English).\nUse Markdown. Output only the content, no preamble.`,
    'You are an expert copywriter and social media content creator who writes engaging, original content.'
  );
  showText($('#wrOut'), out);
});

/* =========================================================
   TRANSLATE
   ========================================================= */
$('#trGo').onclick = e => busy(e.currentTarget, async () => {
  const t = $('#trText').value.trim(); if (!t) return toast('লেখা দাও', 'err');
  const instr = `Translate the following text into ${langOf('#trLang')}. Style: ${$('#trStyle').value}. Output ONLY the translation.`;
  if (apiKey) return showText($('#trOut'), await generate([{ text: `${instr}\n\n${t}` }]));
  // ফ্রি মোড: বড় লেখা অনুচ্ছেদ ধরে টুকরো করে অনুবাদ
  const st = statusFor($('#trGo'));
  try {
    const paras = t.split(/\n{2,}/), parts = [];
    let cur = '';
    for (const p of paras) { if ((cur + p).length > 5000 && cur) { parts.push(cur); cur = ''; } cur += (cur ? '\n\n' : '') + p; }
    if (cur) parts.push(cur);
    const out = [];
    for (let i = 0; i < parts.length; i++) {
      if (parts.length > 1) st.set(`অনুবাদ হচ্ছে: অংশ ${i + 1}/${parts.length}`);
      out.push(await freeText([{ role: 'user', content: `${instr}\n\n${parts[i].slice(0, 9000)}` }], st.set));
    }
    showText($('#trOut'), out.join('\n\n'));
  } finally { st.done(); }
});

/* =========================================================
   DESCRIBE IMAGE
   ========================================================= */
wireDrop($('#dsDrop'), $('#dsFile'), imagePreview($('#dsPreview')));
$('#dsGo').onclick = e => busy(e.currentTarget, async () => {
  const f = $('#dsFile').files[0]; if (!f) return toast('ছবি দাও', 'err');
  const mode = $('#dsMode').value;
  if (!apiKey) {
    if ($('#dsMode').selectedIndex !== 0) return toast('ফ্রি মোডে শুধু "লেখা বের করো (OCR)" চলে। বর্ণনা/প্রম্পটের জন্য Gemini key লাগবে।', 'err');
    const st = statusFor($('#dsGo'));
    try { showText($('#dsOut'), await ocrImage(f, st.set)); } finally { st.done(); }
    return;
  }
  const langNote = /OCR|prompt/i.test(mode) ? '' : ` Answer in ${langOf('#dsLang')}.`;
  const out = await generate([await filePart(f), { text: mode + langNote + ' Use Markdown.' }]);
  showText($('#dsOut'), out);
});

/* =========================================================
   TEXT TO SPEECH
   ========================================================= */
const GEMINI_VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Aoede', 'Leda', 'Orus', 'Zephyr', 'Enceladus', 'Sulafat'];
function fillVoices() {
  const sel = $('#ttsVoice');
  if ($('#ttsEngine').value === 'gemini') {
    sel.innerHTML = GEMINI_VOICES.map(v => `<option>${v}</option>`).join('');
  } else {
    const vs = (window.speechSynthesis?.getVoices() || []);
    vs.sort((a, b) => (b.lang.startsWith('bn') - a.lang.startsWith('bn')));
    sel.innerHTML = vs.map((v, i) => `<option value="${i}">${v.name} (${v.lang})</option>`).join('') || '<option value="">ডিফল্ট</option>';
  }
}
$('#ttsEngine').onchange = fillVoices;
if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => { if ($('#ttsEngine').value === 'browser') fillVoices(); };
fillVoices();

function pcmToWav(b64, rate = 24000) {
  const pcm = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const buf = new ArrayBuffer(44 + pcm.length); const v = new DataView(buf);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, pcm.length, true); new Uint8Array(buf, 44).set(pcm);
  return new Blob([buf], { type: 'audio/wav' });
}

$('#ttsGo').onclick = e => busy(e.currentTarget, async () => {
  const text = $('#ttsText').value.trim(); if (!text) return toast('লেখা দাও', 'err');
  const out = $('#ttsOut');
  if ($('#ttsEngine').value === 'browser') {
    if (!window.speechSynthesis) return toast('এই ব্রাউজারে ভয়েস সাপোর্ট নেই', 'err');
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = speechSynthesis.getVoices()[$('#ttsVoice').value];
    if (v) { u.voice = v; u.lang = v.lang; }
    speechSynthesis.speak(u);
    out.innerHTML = '<p>🔊 বাজছে... (ব্রাউজার ভয়েস ডাউনলোড করা যায় না — ডাউনলোডের জন্য Gemini ভয়েস বেছে নাও)</p><button class="btn ghost small">⏹ থামাও</button>';
    out.querySelector('button').onclick = () => speechSynthesis.cancel();
    return;
  }
  if (needKey()) return;
  const style = $('#ttsStyle').value.trim();
  const res = await api(`models/${models.tts}:generateContent`, {
    contents: [{ parts: [{ text: style ? `${style}:\n${text}` : text }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: $('#ttsVoice').value } } } },
  });
  const d = res.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData;
  if (!d) throw new Error('অডিও আসেনি।');
  const rate = +((d.mimeType || '').match(/rate=(\d+)/)?.[1] || 24000);
  const url = URL.createObjectURL(pcmToWav(d.data, rate));
  const box = document.createElement('div');
  box.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-bottom:14px';
  box.innerHTML = `<audio src="${url}" controls autoplay></audio><button class="btn ghost small">⬇️ ডাউনলোড (.wav)</button>`;
  box.querySelector('button').onclick = () => download(url, 'voice.wav');
  out.prepend(box);
});

/* =========================================================
   SPEECH TO TEXT
   ========================================================= */
let sttBlob = null, recorder = null, chunks = [];
function setSttSource(blob, label) {
  sttBlob = blob; $('#sttSrc').textContent = label;
  const a = $('#sttAudio'); a.src = URL.createObjectURL(blob); a.hidden = false;
}
$('#sttFile').onchange = e => { const f = e.target.files[0]; if (f) setSttSource(f, '📁 ' + f.name); };
$('#sttRec').onclick = async () => {
  const btn = $('#sttRec');
  if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recorder = new MediaRecorder(stream); chunks = [];
    recorder.ondataavailable = ev => chunks.push(ev.data);
    recorder.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      const type = recorder.mimeType || 'audio/webm';
      setSttSource(new Blob(chunks, { type }), '🎙️ রেকর্ড করা অডিও');
      btn.textContent = '⏺ আবার রেকর্ড করো';
    };
    recorder.start(); btn.textContent = '⏹ রেকর্ড থামাও';
  } catch { toast('মাইক্রোফোন ব্যবহারের অনুমতি পাওয়া যায়নি', 'err'); }
};
$('#sttGo').onclick = e => busy(e.currentTarget, async () => {
  if (!apiKey) return toast('অডিও ফাইল থেকে লেখার জন্য Gemini key লাগবে। ফ্রিতে "লাইভ ডিক্টেশন" ব্যবহার করো।', 'err');
  if (!sttBlob) return toast('আগে রেকর্ড করো বা ফাইল দাও', 'err');
  const file = sttBlob instanceof File ? sttBlob : new File([sttBlob], 'rec.webm', { type: (sttBlob.type || 'audio/webm').split(';')[0] });
  const out = await generate([await filePart(file), { text: `${$('#sttMode').value} Selected language: ${langOf('#sttLang')}.` }]);
  showText($('#sttOut'), out);
});

/* ফ্রি লাইভ ডিক্টেশন — ব্রাউজারের নিজস্ব স্পিচ রিকগনিশন (Chrome/Edge) */
let dictation = null;
$('#sttLive').onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast('এই ব্রাউজারে লাইভ ডিক্টেশন নেই — Chrome বা Edge ব্যবহার করো।', 'err');
  const btn = $('#sttLive');
  if (dictation) { dictation.stop(); return; }
  const rec = new SR();
  rec.lang = $('#sttLiveLang').value; rec.continuous = true; rec.interimResults = true;
  let finalText = '';
  rec.onresult = ev => {
    let interim = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const r = ev.results[i];
      if (r.isFinal) finalText += r[0].transcript + ' '; else interim += r[0].transcript;
    }
    $('#sttOut').innerHTML = md(finalText + (interim ? `*${interim}*` : ''));
  };
  rec.onerror = ev => { if (ev.error !== 'no-speech' && ev.error !== 'aborted') toast('ডিক্টেশন এরর: ' + ev.error, 'err'); };
  rec.onend = () => {
    dictation = null; btn.textContent = '🗣️ লাইভ ডিক্টেশন (ফ্রি)';
    if (finalText.trim()) showText($('#sttOut'), finalText.trim());
  };
  rec.start(); dictation = rec; btn.textContent = '⏹ ডিক্টেশন থামাও';
  toast('বলা শুরু করো... 🎙️');
};

/* ---------------- start ---------------- */
refreshKeyStatus();
const startView = location.hash.slice(1);
if (startView && $(`#view-${startView}`)) showView(startView);
