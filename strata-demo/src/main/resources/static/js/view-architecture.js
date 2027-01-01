let archRendered = false;

const STACK_LAYERS = [
  ['06', 'Sealed Segments (SegmentedDurableIndex)', 'STORAGE · IMMUTABLE', 'Immutable mmap .seg files, per-segment dead-slot BitSets, and atomic MANIFEST checkpoints (FlatIndex mutations only).', ''],
  ['05', 'Write-Ahead Log (WalWriter / WalRecovery)', 'STORAGE · DURABLE', 'Append-only v2 binary log with LSN continuity, IEEE CRC32 per record, single-writer FileLock, and torn-tail truncation.', ''],
  ['04', 'ProductQuantizer / PqFlatIndex', 'INDEX · COMPRESSED', '8-bit PQ (M subvectors, k-means++) zero-alloc ADC byte-table scan + optional exact top-R re-rank; non-durable.', 'is-pq'],
  ['03', 'HnswIndex', 'INDEX · APPROXIMATE', 'Multi-layer proximity graph over off-heap Arena vectors and on-heap primitive adjacency; non-durable, no delete.', 'is-hnsw'],
  ['02', 'FlatIndex', 'INDEX · EXACT', 'Contiguous 64B-aligned off-heap Arena vector store with swap-remove delete and baseline recall oracle.', 'is-flat'],
  ['01', 'Distance Kernels (VectorDistance / ScalarDistance)', 'FOUNDATION · MATH', 'SIMD L2², Cosine & Dot over MemorySegments (256-bit local AVX2, 512-bit CI) + scalar reference substrate.', 'is-base']
];

const UNBUILT = [
  ['01', 'Typed filters & query planner', 'Metadata storage, filter predicates, and cost-based execution plans do not exist yet.'],
  ['02', 'Segment compaction / merging', 'Sealed segments accumulate linearly; deleted slots stay on disk until compacted.'],
  ['03', 'Concurrent readers & epoch reclamation', 'Indexes are single-owner (dashboard serializes reads via isolated single-thread executors).'],
  ['04', 'Durable HNSW & PQ indexes', 'Only FlatIndex mutations persist via WAL and sealed segments.'],
  ['05', 'IVF coarse quantizer & PQ Cosine', 'PQ scans every code vector linearly and rejects COSINE.']
];

export function initArchitectureView() {
  if (archRendered) return;
  archRendered = true;
  const root = document.getElementById('view-architecture');
  root.className = 'view-panel view-stack';
  root.innerHTML = `
    <div class="arch-split">
      <section class="panel-card" aria-label="Implemented engine layers, ordered bottom to top">
        <header class="card-head">
          <div>
            <p class="section-eyebrow tnum">IMPLEMENTED STACK &middot; BOTTOM TO TOP</p>
            <h2>Engine layers</h2>
            <p class="card-sub">Verified 303 tests (252 <code>strata-core</code> + 32 <code>strata-storage</code> + 19 <code>strata-demo</code>; 0 failures). Deepest layer sits at the bottom.</p>
          </div>
        </header>
        <div class="strata-elevation">
          <div class="elev-ruler" aria-hidden="true">
            <span class="elev-top">TOP</span>
            <div class="elev-line"></div>
            <span>BASE</span>
          </div>
          <div class="strata-stack">
            ${STACK_LAYERS.map(([num, name, role, desc, cls]) => `
              <div class="stack-layer ${cls}">
                <span class="layer-num tnum">${num}</span>
                <div class="layer-main">
                  <div class="layer-title">
                    ${cls === 'is-pq' ? '<span class="shape-glyph shape-small-dot" aria-hidden="true"></span>' : ''}
                    ${cls === 'is-hnsw' ? '<span class="shape-glyph shape-triangle" aria-hidden="true"></span>' : ''}
                    ${cls === 'is-flat' ? '<span class="shape-glyph shape-outline-square" aria-hidden="true"></span>' : ''}
                    <span>${name}</span>
                  </div>
                  <span class="layer-desc">${desc}</span>
                </div>
                <span class="layer-role tnum">${role}</span>
              </div>`).join('')}
          </div>
        </div>
      </section>

      <aside class="panel-card" aria-label="Features not built yet">
        <header class="card-head">
          <div>
            <p class="section-eyebrow tnum">OUT OF SCOPE &middot; V1</p>
            <h2>Not Built Yet</h2>
            <p class="card-sub">Explicitly omitted from this single-node Java 25 engine.</p>
          </div>
        </header>
        <ul class="unbuilt-list">
          ${UNBUILT.map(([num, title, desc]) => `
            <li class="unbuilt-item">
              <div class="unbuilt-head"><span>${title}</span><span class="tnum">${num}</span></div>
              <span class="u-desc">${desc}</span>
            </li>`).join('')}
        </ul>
        <div class="boundary-box">
          <span class="b-cap">Single-Node Boundary</span>
          <p>Runs locally in one JVM process (off-heap FFM <code>MemorySegment</code> + Vector API SIMD) with zero external vector libraries or distributed consensus.</p>
        </div>
      </aside>
    </div>

    <article class="panel-card">
      <header class="card-head"><h2>Known Limitations (Synced with <code>docs/DESIGN.md</code>)</h2></header>
      <ul class="simple-list two-col-list">
        <li><strong>Stage 2 HNSW uniform-random gate FAIL:</strong> reaches only <code>0.6712</code> recall@10 (<code>4.22x</code>) on 128d uniform noise; passed SIFT1M 100k prefix narrowly at <code>ef=32</code> (<code>0.9528</code>).</li>
        <li><strong>HNSW duplicate-vector limitation:</strong> >M0+1 identical vectors become mostly unreachable under strict Algorithm 4 without pruned backup links.</li>
        <li><strong>PQ memory vs recall tradeoff:</strong> <code>32x</code> compression covers the byte codes only; keeping raw vectors for re-ranking does not cut total RAM, while codes-only drops to <code>0.6256</code> recall on the Stage 3 1,000-query sweep (vs <code>0.6410</code> on the first 100 live queries in Memory).</li>
        <li><strong>Scalar PQ k-means speed:</strong> ~3&ndash;4 min for 100k 128d training vectors on this laptop; validation limited to SIFT1M 100k prefix.</li>
        <li><strong>Segment map heap cost:</strong> <code>liveSegMap</code> retains ~<code>101.8 B/ID</code> on Java heap (~<code>9.71 MiB</code> at 100k; 1M figure is arithmetic extrapolation).</li>
        <li><strong>Durability limits:</strong> Single-laptop timings; process kills do not simulate OS crash or power loss; directory fsync is not available on Windows.</li>
      </ul>
    </article>`;
}
