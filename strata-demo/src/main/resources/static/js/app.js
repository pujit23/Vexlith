import { initIntroView } from '/js/view-intro.js';
import { initSearchView, refreshSearchRender } from '/js/view-search.js';
import { initBenchmarksView, refreshBenchmarksCharts } from '/js/view-benchmarks.js';
import { initMemoryView } from '/js/view-memory.js';
import { initDurabilityView } from '/js/view-durability.js';
import { initArchitectureView } from '/js/view-architecture.js';

const TOKEN = document.querySelector('meta[name="strata-token"]')?.content || '';
const VIEW_META = {
  intro: { title: 'VEXLITH', badge: 'LIVE', kind: 'live', subtitle: 'Single-node Java 25 vector engine.' },
  search: { title: 'Search', badge: 'LIVE', kind: 'live', subtitle: 'Three ways to find the most similar vectors: check all of them, follow a graph, or compare compressed copies.' },
  benchmarks: { title: 'Benchmarks', badge: 'RECORDED', kind: 'recorded', subtitle: 'Single-laptop JMH and report measurements from benchmarks/results/*.md.' },
  memory: { title: 'Memory', badge: 'LIVE', kind: 'live', subtitle: 'Real off-heap footprint comparisons and 100-query codes-only vs re-ranked recall.' },
  durability: { title: 'Durability Lab', badge: 'LIVE', kind: 'live', subtitle: 'Interactive WAL, sealed immutable segments, torn-tail recovery, and child-JVM process kill.' },
  architecture: { title: 'Architecture', badge: 'DOCS', kind: 'docs', subtitle: 'Six implemented layers from math primitives to durable disk, plus explicit V1 exclusions.' }
};

let lastStatus = null;
let engineStats = null;
let searchBooted = false;
let currentView = 'intro';
let pollTimer = null;

async function apiGet(path) {
  let res;
  try {
    res = await fetch(path, { headers: { 'Accept': 'application/json' } });
  } catch (netErr) {
    console.error(`VEXLITH network error requesting ${path}:`, netErr);
    const err = new Error('The local demo server is unreachable.');
    err.isNetwork = true;
    throw err;
  }
  const body = await res.json();
  if (!res.ok) {
    const err = new Error(body.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return body;
}

function getSchemeMeta() {
  return document.querySelector('meta[name="color-scheme"]');
}

function currentEffectiveTheme() {
  const content = getSchemeMeta().content;
  if (content === 'light' || content === 'dark') return content;
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function syncThemeButtons() {
  const dark = currentEffectiveTheme() === 'dark';
  document.querySelectorAll('.btn-theme-toggle').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(!dark));
    btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  });
}

function toggleTheme() {
  const next = currentEffectiveTheme() === 'dark' ? 'light' : 'dark';
  getSchemeMeta().content = next;
  try { localStorage.setItem('strata-scheme', next); } catch (_) {}
  syncThemeButtons();
  refreshSearchRender();
  refreshBenchmarksCharts();
}

function togglePresent() {
  const html = document.documentElement;
  const next = html.dataset.present !== 'true';
  html.dataset.present = String(next);
  document.getElementById('btn-present').setAttribute('aria-pressed', String(next));
  refreshSearchRender();
}

function selectView(viewId) {
  const key = VIEW_META[viewId] ? viewId : 'intro';
  currentView = key;
  document.documentElement.dataset.view = key;
  const meta = VIEW_META[key];
  document.querySelectorAll('.stratum-btn').forEach((btn) => {
    const active = btn.dataset.view === key;
    btn.classList.toggle('is-active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  document.getElementById('view-title').textContent = meta.title;
  document.getElementById('view-subtitle').textContent = meta.subtitle;
  const badge = document.getElementById('view-badge');
  badge.className = `badge badge-kind-${meta.kind}`;
  const shapeCls = meta.kind === 'live' ? 'b-dot' : (meta.kind === 'recorded' ? 'b-ring' : 'b-box');
  badge.replaceChildren(Object.assign(document.createElement('span'), { className: shapeCls }), document.createTextNode(meta.badge));
  document.title = key === 'intro' ? 'VEXLITH' : `${meta.title} | VEXLITH`;

  for (const v of Object.keys(VIEW_META)) {
    const el = document.getElementById(`view-${v}`);
    if (el) el.hidden = v !== key;
  }
  if (key === 'intro') initIntroView({ onNavigate: (t) => { window.location.hash = t; selectView(t); }, onToggleTheme: toggleTheme });
  else if (key === 'search') refreshSearchRender();
  else if (key === 'benchmarks') initBenchmarksView({ apiGet });
  else if (key === 'memory') initMemoryView({ apiGet, getLastStatus: () => lastStatus });
  else if (key === 'durability') initDurabilityView({ apiGet, token: TOKEN });
  else if (key === 'architecture') initArchitectureView();
  syncThemeButtons();
}

async function pollStatus() {
  if (pollTimer !== null) { window.clearTimeout(pollTimer); pollTimer = null; }
  const banner = document.getElementById('loading-banner');
  const loadingText = document.getElementById('loading-text');
  const engineStateEl = document.getElementById('meta-phase').parentElement;
  try {
    const st = await apiGet('/api/status');
    lastStatus = st;
    banner.classList.remove('is-error');
    document.getElementById('meta-phase').textContent = st.phase;
    engineStateEl.classList.toggle('is-ready', Boolean(st.ready));
    engineStateEl.classList.toggle('is-offline', st.phase === 'FAILED');
    document.getElementById('meta-n').textContent = Number(st.n).toLocaleString('en-US');
    document.getElementById('meta-train').textContent = Number(st.trainSize).toLocaleString('en-US');
    document.getElementById('meta-simd').textContent = `${st.simdBits}-bit`;
    document.getElementById('meta-heap').textContent = `${Number(st.maxHeapMiB).toLocaleString('en-US')} MiB`;

    const modePill = document.getElementById('mode-pill');
    modePill.hidden = false;
    modePill.textContent = st.quickMode
      ? `Quick rehearsal: ${Number(st.n).toLocaleString('en-US')} base / ${Number(st.trainSize).toLocaleString('en-US')} PQ train`
      : `Full SIFT1M prefix: ${Number(st.n).toLocaleString('en-US')} base / ${Number(st.trainSize).toLocaleString('en-US')} PQ train`;

    if (st.phase === 'FAILED') {
      banner.hidden = false;
      banner.classList.add('is-error');
      loadingText.textContent = `Startup failed: ${st.error || 'Unknown startup error'}`;
      return;
    }
    if (!st.ready) {
      banner.hidden = false;
      loadingText.textContent = `Loading SIFT engine: ${st.phase} (${(st.phaseElapsedMs / 1000).toFixed(1)}s) — Intro, Benchmarks, and Architecture are ready now.`;
      pollTimer = window.setTimeout(pollStatus, 400);
      return;
    }
    banner.hidden = true;
    if (!searchBooted) {
      searchBooted = true;
      engineStats = await apiGet('/api/stats');
      await initSearchView({ apiGet, st, stats: engineStats, token: TOKEN });
    }
    if (currentView === 'memory') initMemoryView({ apiGet, getLastStatus: () => lastStatus });
    pollTimer = window.setTimeout(pollStatus, 5000);
  } catch (err) {
    document.getElementById('meta-phase').textContent = err.isNetwork ? 'OFFLINE' : 'ERROR';
    engineStateEl.classList.remove('is-ready');
    engineStateEl.classList.add('is-offline');
    banner.hidden = false;
    banner.classList.add('is-error');
    loadingText.textContent = err.isNetwork
      ? 'Server unreachable — confirm the local strata-demo process is running on this host and port.'
      : `Status check failed: ${err.message}`;
    pollTimer = window.setTimeout(pollStatus, 2000);
  }
}

export function applyRowOrder(tbody, orderedNodes, prevTop) {
  const canMoveBefore = typeof tbody.moveBefore === 'function';
  for (const tr of orderedNodes) {
    if (canMoveBefore && tr.isConnected) tbody.moveBefore(tr, null);
    else tbody.append(tr);
  }
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const tr of orderedNodes) {
    const oldY = prevTop.get(tr.dataset.id);
    if (oldY === undefined) continue;
    const dy = oldY - tr.getBoundingClientRect().top;
    if (Math.abs(dy) < 1) continue;
    tr.style.transition = 'none';
    tr.style.transform = `translateY(${dy}px)`;
    requestAnimationFrame(() => {
      tr.style.transition = 'transform 220ms ease-out';
      tr.style.transform = '';
    });
  }
}

export function pcaPalette() {
  const isLight = currentEffectiveTheme() === 'light';
  return isLight
    ? { bg: '#FFFFFF', surf: '#F4F5F7', grid: '#D4D4D8', muted: '#525252', text: '#0d0d0d', accent: '#0000ff', flat: '#0F766E', hnsw: '#B45309', pq: '#7E22CE', fail: '#DC2626' }
    : { bg: '#0d0d0d', surf: '#161616', grid: '#252525', muted: '#9e9ea9', text: '#ffffff', accent: '#8b8bfe', flat: '#2DD4BF', hnsw: '#F59E0B', pq: '#d896ff', fail: '#F87171' };
}

window.addEventListener('storage', (e) => {
  if (e.key === 'strata-scheme' && (e.newValue === 'light' || e.newValue === 'dark')) {
    getSchemeMeta().content = e.newValue;
    syncThemeButtons();
    refreshSearchRender();
    refreshBenchmarksCharts();
  }
});

document.addEventListener('DOMContentLoaded', () => {
  syncThemeButtons();
  document.getElementById('btn-theme').addEventListener('click', toggleTheme);
  document.getElementById('btn-present').addEventListener('click', togglePresent);
  document.querySelectorAll('.stratum-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.location.hash = btn.dataset.view;
      selectView(btn.dataset.view);
    });
  });
  document.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey && !e.altKey) togglePresent();
  });
  const initialHash = window.location.hash.replace('#', '');
  selectView(initialHash || 'intro');
  pollStatus();
});
