const SEAL_STEPS = [
  ['WAL sync', 'S0', 'Sync active WAL (W1) via FileChannel.force(true) up to checkpointLsn = K.'],
  ['Write seg.tmp', 'S1', 'Stream active FlatIndex entries, pendingDeletes tombstones, and CRC32 trailer into seg-NNNNNN.seg.tmp.'],
  ['Force & close', 'S2', 'Call force(true) and close seg-NNNNNN.seg.tmp so the temp segment is durable on disk before rename.'],
  ['Rename segment + dir fsync', 'S3', 'Atomic rename seg.tmp -> seg-NNNNNN.seg, fsync directory (not available on Windows), and mmap+CRC32 verify.'],
  ['Write MANIFEST.tmp', 'S4', 'Encode next MANIFEST (generation G+1, ckpt K, activeWal = W2) into MANIFEST.tmp and force(true).'],
  ['MANIFEST commit', 'S5', 'Atomic rename MANIFEST.tmp -> MANIFEST + dir fsync (COMMIT POINT; directory fsync not available on Windows).'],
  ['Create new log', 'S6', 'Create and force new empty v2 WAL W2 (firstLsn = K+1) + dir fsync.'],
  ['Close & delete old log', 'S7', 'Close old WAL W1, delete W1 from disk, and fsync directory (directory fsync not available on Windows).'],
  ['Swap in-memory state', 'S8', 'Construct fresh empty FlatIndex and atomically swap sealedSegments, liveSegMap, wal, and manifest in memory.']
];

let ctx = null;
let pollHandle = null;
let inAction = false;
let lastLabState = { active: false, busy: false };

function plainLabMessage(raw) {
  if (!raw || raw === 'idle') return 'Lab inactive.';
  if (raw === 'start') return 'Lab started in a fresh throwaway %TEMP% directory.';
  if (raw === 'seal') return 'Manual seal completed — flushed active entries into a sealed segment.';
  let m;
  if ((m = /^add\((\d+)\)$/.exec(raw))) return `Added ${Number(m[1]).toLocaleString('en-US')} SIFT vectors to the active WAL.`;
  if ((m = /^delete\((\d+)\)$/.exec(raw))) return `Deleted ${Number(m[1]).toLocaleString('en-US')} vectors (tombstones logged).`;
  if ((m = /^torn\((\d+)B->cut=(\d+)B\)$/.exec(raw))) return `Simulated torn write (${m[1]} garbage bytes appended); reopened and trimmed ${m[2]} B torn tail.`;
  if ((m = /^kill\(targetAck=(\d+)\)$/.exec(raw))) return `Spawned child writer with autoSealOps=4 (each 4-op cycle adds 3, deletes 1, and auto-seals), stopping after ${m[1]} ACKs.`;
  if ((m = /^killRecover\(acked=(\d+),recovered=(\d+)\)$/.exec(raw))) return `Writer killed. ${m[1]} writes acknowledged, ${m[2]} recovered (autoSealOps=4 creates auto-seals every 4 ops).`;
  return raw;
}

export async function initDurabilityView({ apiGet, token }) {
  const root = document.getElementById('view-durability');
  if (ctx) {
    refreshState();
    return;
  }
  ctx = { apiGet, token };
  root.className = 'view-panel view-stack';
  root.innerHTML = `
    <div class="callout-banner">
      <div><strong>Scope &amp; durability honesty:</strong> A killed process is not a power cut. These tests cannot prove survival of power loss (OS page cache &amp; SSD firmware flush behavior are outside user-space process kill tests).</div>
    </div>
    <div class="controls-bar">
      <button type="button" class="btn-secondary btn-primary lab-btn lab-start" data-act="/api/lab/start">Start lab</button>
      <button type="button" class="btn-secondary lab-btn lab-needs-active" data-act="/api/lab/add?count=100" disabled>Add 100 SIFT vectors</button>
      <button type="button" class="btn-secondary lab-btn lab-needs-active" data-act="/api/lab/delete?count=10" disabled>Delete 10 vectors</button>
      <button type="button" class="btn-secondary lab-btn lab-needs-active" data-act="/api/lab/seal" disabled>Seal now</button>
      <button type="button" class="btn-secondary btn-danger lab-btn lab-needs-active" data-act="/api/lab/kill?autoSealOps=4" disabled>Kill writer &amp; recover</button>
      <button type="button" class="btn-secondary lab-btn lab-needs-active" data-act="/api/lab/torn?bytes=12" disabled title="Closes WAL, appends 12 partial garbage bytes, reopens and measures tornTailBytesCut">Simulate a torn write <span class="badge">SIMULATED</span></button>
      <button type="button" class="btn-secondary lab-btn lab-needs-active" data-act="/api/lab/reset" disabled>Reset lab</button>
      <p id="lab-action-msg" class="search-status tnum" role="status" aria-live="polite">Click Start lab to enable lab actions.</p>
    </div>

    <section class="kpi-grid-4" aria-label="Live lab summary cards">
      <article class="kpi-card"><div class="kpi-head"><span>Live vectors</span><span class="tnum">LIVE</span></div><div id="kpi-live-vecs" class="kpi-val tnum">—</div><span class="kpi-sub">Active + sealed live slots</span></article>
      <article class="kpi-card"><div class="kpi-head"><span>Sealed segments</span><span class="tnum">LIVE</span></div><div id="kpi-segs" class="kpi-val tnum">—</div><span class="kpi-sub">Immutable mmap segments</span></article>
      <article class="kpi-card"><div class="kpi-head"><span>Checkpoint LSN</span><span class="tnum">LIVE</span></div><div id="kpi-ckpt" class="kpi-val tnum">—</div><span id="kpi-gen" class="kpi-sub">Manifest gen —</span></article>
      <article id="kpi-rec-card" class="kpi-card"><div class="kpi-head"><span>Last recovery</span><span id="kpi-rec-badge" class="tnum">LIVE</span></div><div id="kpi-rec-val" class="kpi-val tnum">—</div><span id="kpi-torn-sub" class="kpi-sub">Awaiting kill or torn-tail run</span></article>
    </section>

    <article class="panel-card">
      <header class="card-head">
        <div>
          <h2>Segment Sealing Protocol (S0 &ndash; S8)</h2>
          <p class="card-sub">Matched to <code>SegmentedDurableIndex.seal()</code> &amp; <code>docs/DESIGN.md</code>. Before S5, a crash rolls back via WAL replay; at S5, MANIFEST commits atomically.</p>
        </div>
        <span class="badge badge-kind-docs"><span class="b-box" aria-hidden="true"></span>DOCS</span>
      </header>
      <div id="seal-stepper" class="stepper-grid"></div>
      <p id="seal-step-desc" class="chart-note"></p>
    </article>

    <div class="bench-grid">
      <article class="panel-card">
        <header class="card-head">
          <div>
            <h2>Live Lab Telemetry (<code>SegmentedDurableIndex</code> in <code>%TEMP%</code>)</h2>
            <p id="lab-dir-label" class="card-sub">Inactive &mdash; click Start lab to open a throwaway %TEMP% index.</p>
          </div>
          <span id="lab-badge-pill" class="badge badge-kind-live"><span class="b-dot" aria-hidden="true"></span>LIVE</span>
        </header>
        <div class="table-wrap" tabindex="0"><table><tbody id="lab-telemetry-body"></tbody></table></div>
      </article>
      <article class="panel-card">
        <header class="card-head"><h2>Recent Lab Operations</h2></header>
        <ul id="lab-events" class="simple-list"></ul>
        <p class="chart-note">Kill writer adds more vectors and seals automatically, so segment and vector counts increase.</p>
      </article>
    </div>`;

  root.querySelectorAll('.lab-btn').forEach((btn) => btn.addEventListener('click', () => runLabAction(btn.dataset.act)));
  renderStepper(5);
  await refreshState();
}

function renderStepper(activeIdx) {
  const box = document.getElementById('seal-stepper');
  box.innerHTML = SEAL_STEPS.map(([label, code], idx) => `
    <button type="button" class="step-btn ${idx === 5 ? 'is-commit' : ''} ${idx === activeIdx ? 'is-selected' : ''}" data-step="${idx}">
      <span class="step-btn-top"><span>${code}</span>${idx === 5 ? '<span>COMMIT</span>' : ''}</span>
      <span>${label}</span>
    </button>`).join('');
  document.getElementById('seal-step-desc').textContent = `${SEAL_STEPS[activeIdx][1]} ${SEAL_STEPS[activeIdx][0]}: ${SEAL_STEPS[activeIdx][2]}`;
  box.querySelectorAll('.step-btn').forEach((b) => b.addEventListener('click', () => renderStepper(Number(b.dataset.step))));
}

function syncButtonStates(st) {
  const busy = inAction || Boolean(st.busy);
  const active = Boolean(st.active);
  document.querySelectorAll('#view-durability .lab-start').forEach((b) => { b.disabled = busy || active; });
  document.querySelectorAll('#view-durability .lab-needs-active').forEach((b) => { b.disabled = busy || !active; });
}

async function runLabAction(path) {
  const msg = document.getElementById('lab-action-msg');
  inAction = true;
  syncButtonStates(lastLabState);
  msg.textContent = `Running ${path}…`;
  if (path.includes('/kill')) startFastPoll();
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'X-Strata-Token': ctx.token, 'Content-Type': 'application/json' },
      body: '{}'
    });
    const st = await res.json();
    if (!res.ok) msg.textContent = `Error ${res.status}: ${st.error || 'Request rejected'}`;
    else { applyLabState(st); msg.textContent = plainLabMessage(st.lastOp); }
  } catch (err) {
    msg.textContent = `Lab error: ${err.message}`;
  } finally {
    inAction = false;
    stopFastPoll();
    syncButtonStates(lastLabState);
  }
}

function startFastPoll() { stopFastPoll(); pollHandle = window.setInterval(refreshState, 250); }
function stopFastPoll() { if (pollHandle !== null) { window.clearInterval(pollHandle); pollHandle = null; } }
async function refreshState() {
  if (!ctx) return;
  try { applyLabState(await ctx.apiGet('/api/lab/state')); } catch (_) {}
}

function applyLabState(st) {
  lastLabState = st;
  const badge = document.getElementById('lab-badge-pill');
  if (!badge) return;
  syncButtonStates(st);
  badge.textContent = st.badge === 'SIMULATED' ? 'SIMULATED' : '■ LIVE';
  document.getElementById('lab-dir-label').textContent = st.active
    ? `Temp dir: ${st.tempDirName} · ${plainLabMessage(st.lastOp)}`
    : 'Inactive — click Start lab to open a throwaway %TEMP% index.';

  document.getElementById('kpi-live-vecs').textContent = st.active ? Number(st.size).toLocaleString('en-US') : '—';
  document.getElementById('kpi-segs').textContent = st.active ? String(st.segmentCount) : '—';
  document.getElementById('kpi-ckpt').textContent = st.active ? String(st.checkpointLsn) : '—';
  document.getElementById('kpi-gen').textContent = `Manifest gen ${st.manifestGeneration}`;
  const recOk = st.lastAcked > 0 && st.lastRecoveredOps >= st.lastAcked;
  document.getElementById('kpi-rec-card').classList.toggle('is-pass', recOk);
  document.getElementById('kpi-rec-badge').textContent = recOk ? 'PASS' : 'LIVE';
  const recVal = document.getElementById('kpi-rec-val');
  recVal.classList.toggle('is-pass', recOk);
  recVal.textContent = st.lastAcked > 0 ? `${st.lastAcked} ack / ${st.lastRecoveredOps} rec` : 'No kill yet';
  document.getElementById('kpi-torn-sub').textContent = `Torn-tail cut: ${Number(st.tornTailBytesCut).toLocaleString('en-US')} B (${st.badge})`;

  const rows = [
    ['Phase', st.phase], ['Replayed on last open', String(st.openedReplayedRecords)],
    ['Active WAL bytes', `${Number(st.walBytes).toLocaleString('en-US')} B`],
    ['Last torn-tail cut', `${Number(st.tornTailBytesCut).toLocaleString('en-US')} B (${st.badge})`],
    ['Last child kill', `${st.lastAcked} acknowledged, ${st.lastRecoveredOps} recovered`]
  ];
  document.getElementById('lab-telemetry-body').innerHTML = rows.map(([k, v]) => `<tr><th scope="row">${k}</th><td class="tnum">${v}</td></tr>`).join('');
  document.getElementById('lab-events').innerHTML = st.events.length ? st.events.map((e) => `<li>${plainLabMessage(e)}</li>`).join('') : '<li>No lab events yet.</li>';
  if (!inAction && st.error) document.getElementById('lab-action-msg').textContent = `Lab error: ${st.error}`;
}
