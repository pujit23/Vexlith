let renderedStats = false;

export async function initMemoryView({ apiGet, getLastStatus }) {
  if (renderedStats) return;
  const root = document.getElementById('view-memory');
  root.className = 'view-panel view-stack';
  try {
    const s = await apiGet('/api/stats');
    renderedStats = true;
    renderMemory(root, s);
  } catch (err) {
    if (err.isNetwork) {
      renderErrorBanner(root, apiGet, getLastStatus, 'Server unreachable',
        'Could not connect to the local demo server. Confirm strata-demo is running on this host and port, then click Retry.', true);
      return;
    }
    let st = getLastStatus ? getLastStatus() : null;
    try { st = await apiGet('/api/status'); } catch (_) {}
    if (err.status === 503 || (st && !st.ready && st.phase !== 'FAILED')) {
      const phase = st ? st.phase : 'STARTING';
      const elapsed = st ? `${(st.phaseElapsedMs / 1000).toFixed(1)}s` : '—';
      renderErrorBanner(root, apiGet, getLastStatus, 'Engine still loading',
        `Current phase: ${phase} (${elapsed} elapsed). Memory & PQ accounting loads as soon as engine startup reaches READY.`, false);
      return;
    }
    renderErrorBanner(root, apiGet, getLastStatus, `Memory endpoint error (HTTP ${err.status || '?'})`, err.message, true);
  }
}

function renderErrorBanner(root, apiGet, getLastStatus, heading, detail, isError) {
  root.innerHTML = `
    <div class="callout-banner ${isError ? 'is-error' : ''}">
      <div><strong>${heading}:</strong> ${detail}</div>
      <button id="btn-memory-retry" type="button" class="btn-secondary">Retry</button>
    </div>`;
  document.getElementById('btn-memory-retry').addEventListener('click', () => initMemoryView({ apiGet, getLastStatus }));
}

function fmtMiB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB (${Number(bytes).toLocaleString('en-US')} B)`;
}

function renderMemory(root, s) {
  const maxBytes = Math.max(1, s.pqOriginalsTotalBytes, s.flatStoredBytes);
  const ratioCodeOnly = (s.flatStoredBytes / Math.max(1, s.pqStoredCodeBytes)).toFixed(2);
  const bars = [
    { label: 'FlatIndex stored vectors (size * dim * 4)', bytes: s.flatStoredBytes, cls: 'bar-flat' },
    { label: 'HnswIndex raw stored vectors (off-heap Arena)', bytes: s.hnswRawStoredBytes, cls: 'bar-hnsw' },
    { label: 'PqFlatIndex (keepOriginals=true total: raw + codes + codebook)', bytes: s.pqOriginalsTotalBytes, cls: 'bar-pq' },
    { label: 'PqFlatIndex stored PQ codes (16 B/vec)', bytes: s.pqStoredCodeBytes, cls: 'bar-pq' },
    { label: 'PqFlatIndex allocated code buffer (allocatedCodeBytes)', bytes: s.pqAllocCodeBytes, cls: 'bar-pq' },
    { label: 'ProductQuantizer codebook (256 * dim * 4)', bytes: s.pqCodebookBytes, cls: 'bar-pq-soft' }
  ];

  root.innerHTML = `
    <div class="callout-banner">
      <div><strong>Compression honesty note:</strong> 32x compression applies to the code store only; with originals kept for re-ranking, total memory is not reduced (${fmtMiB(s.pqOriginalsTotalBytes)}), and codes-only recall is much lower.</div>
    </div>

    <article class="panel-card">
      <header class="card-head">
        <div>
          <h2>Memory Footprint (${Number(s.n).toLocaleString('en-US')} Vectors &times; ${s.dim} Dimensions)</h2>
          <p class="card-sub">Code-store ratio: <strong class="tnum">${ratioCodeOnly}x</strong> smaller vs raw floats (${s.quickMode ? 'Quick rehearsal 20k train' : `Trained on ${Number(s.trainSize).toLocaleString('en-US')} learn vectors`})</p>
        </div>
        <span class="badge badge-kind-live"><span class="b-dot" aria-hidden="true"></span>LIVE</span>
      </header>
      <div class="storage-bars">
        ${bars.map((b) => `
          <div class="bar-row">
            <div class="bar-meta"><span>${b.label}</span><strong class="tnum">${fmtMiB(b.bytes)}</strong></div>
            <div class="bar-track"><div class="bar-fill ${b.cls}" style="width:${Math.max(1.5, (b.bytes / maxBytes) * 100).toFixed(1)}%"></div></div>
          </div>`).join('')}
      </div>
      <p class="chart-note">FlatIndex, HnswIndex, and PQ raw-original allocation capacities and HNSW on-heap adjacency bytes have no public size accessors and are omitted.</p>
    </article>

    <section class="kpi-grid-3" aria-label="Live recall comparison across first queries">
      <article class="kpi-card">
        <div class="kpi-head"><span><span class="shape-glyph shape-outline-square" aria-hidden="true"></span> Exact (Flat)</span><span class="tnum">LIVE</span></div>
        <div class="kpi-val tnum">1.0000</div>
        <div class="kpi-sub">Oracle reference over first ${s.evalQueries} SIFT queries (reads full raw vectors).</div>
      </article>
      <article class="kpi-card is-pass">
        <div class="kpi-head"><span>PQ with Re-rank (R=100)</span><span class="tnum">LIVE</span></div>
        <div class="kpi-val is-pass tnum">${s.pqRerankRecall.toFixed(4)}</div>
        <div class="kpi-sub">Scans ${fmtMiB(s.pqStoredCodeBytes)} codes, re-checks top 100 originals (${fmtMiB(s.pqOriginalsTotalBytes)} total).</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-head"><span>PQ Codes Only (R=0)</span><span class="tnum">LIVE</span></div>
        <div class="kpi-val is-fail tnum">${s.pqCodesOnlyRecall.toFixed(4)}</div>
        <div class="kpi-sub">Drops originals (encode time ${s.codesOnlyEncodeMs.toFixed(1)} ms). Stage 3 1,000-query sweep: 0.6256 vs 0.9909 at R=100.</div>
      </article>
    </section>`;
}
