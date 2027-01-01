let introRendered = false;

export function initIntroView({ onNavigate, onToggleTheme }) {
  if (introRendered) return;
  introRendered = true;
  const root = document.getElementById('view-intro');
  const ghHref = ['https', '://github.com/pujit23/strata23'].join('');
  root.className = 'view-panel intro-landing';
  root.innerHTML = `
    <header class="intro-topbar">
      <div class="intro-topbar-in">
        <div id="intro-brand-slot" class="rail-brand"></div>
        <nav class="intro-nav" aria-label="Views">
          <button type="button" class="intro-nav-link" data-nav="search">Search</button>
          <button type="button" class="intro-nav-link" data-nav="benchmarks">Benchmarks</button>
          <button type="button" class="intro-nav-link" data-nav="memory">Memory</button>
          <button type="button" class="intro-nav-link" data-nav="durability">Durability Lab</button>
          <button type="button" class="intro-nav-link" data-nav="architecture">Architecture</button>
        </nav>
        <div class="intro-top-actions">
          <button id="intro-btn-theme" type="button" class="tool-btn btn-theme-toggle" aria-pressed="false" aria-label="Switch to light theme" title="Toggle light or dark theme"></button>
        </div>
      </div>
    </header>

    <div class="intro-wrap">
      <section class="intro-hero">
        <div>
          <h1><span>Enduring memory in</span><span>high-dimensional space.</span></h1>
          <p class="intro-lead">Vector search, built in layers.</p>
          <div class="intro-actions">
            <button type="button" class="intro-btn intro-btn-primary" data-nav="search">Open Console</button>
            <button type="button" class="intro-btn" data-nav="architecture">Read Spec</button>
          </div>
        </div>
        <div class="intro-hero-art">
          <img class="atlas-img" src="/images/atlas-sphere.png" alt="Engraving of Atlas bearing a celestial sphere overlaid with geometric drafting circles">
        </div>
      </section>
    </div>

    <div class="intro-wrap">
      <section class="intro-section" aria-label="Query mechanism">
        <h2 class="intro-section-title">How a vector becomes an answer</h2>
        <div class="intro-flow" role="group" aria-label="Three-stage query pipeline: Vector encoding, HNSW graph traversal, Nearest neighbor ranking">
          <span class="intro-step-kicker intro-step-1">01 &middot; VECTOR</span>
          <div class="intro-step-frame intro-step-1">
            <svg class="intro-step-svg" viewBox="0 0 320 156" fill="none" aria-hidden="true">
              <path d="M44 20V116M40 112H278" stroke="var(--schem-anno)" stroke-width="1"/>
              <path d="M41 90H47M41 68H47M41 46H47M41 24H47M92 109V115M140 109V115M188 109V115M236 109V115" stroke="var(--schem-anno)" stroke-width="0.9"/>
              <path d="M44 36H236M236 36V112" stroke="var(--schem-anno)" stroke-width="1" stroke-dasharray="3 3"/>
              <path d="M44 112L236 36" stroke="var(--accent-ink)" stroke-width="2"/>
              <circle cx="44" cy="112" r="2.5" fill="var(--bg)" stroke="var(--schem-anno)" stroke-width="1.2"/>
              <circle cx="236" cy="36" r="4" fill="var(--accent-ink)"/>
              <path d="M44 125v5h192v-5" stroke="var(--schem-anno)" stroke-width="0.9"/>
              <text x="33" y="123" font-family="var(--mono)" font-size="10" fill="var(--schem-anno)">0</text>
              <text x="116" y="60" font-family="var(--mono)" font-size="10" fill="var(--schem-anno)">v &isin; &#x211D;<tspan font-size="7.5" dy="-3.5">128</tspan></text>
              <text x="242" y="39" font-family="var(--mono)" font-size="10" fill="var(--schem-anno)">(x<tspan font-size="7.5" dy="2">i</tspan><tspan dy="-2">, y</tspan><tspan font-size="7.5" dy="2">i</tspan><tspan dy="-2">)</tspan></text>
              <text x="140" y="143" text-anchor="middle" font-family="var(--mono)" font-size="10" fill="var(--schem-anno)">512 B &middot; 64 B aligned</text>
            </svg>
          </div>
          <div class="intro-step-meta intro-step-1">
            <p class="intro-step-title">128 floats in continuous space</p>
            <p class="intro-step-desc">Aligned off-heap FFM MemorySegment</p>
          </div>

          <svg class="intro-flow-arrow intro-flow-arrow-1" viewBox="0 0 28 16" fill="none" aria-hidden="true">
            <path d="M2 8H24" stroke="var(--border)" stroke-width="1.5"/>
            <path d="M18 3l7 5-7 5" stroke="var(--accent-ink)" stroke-width="1.5"/>
          </svg>

          <span class="intro-step-kicker is-hnsw intro-step-2">02 &middot; HNSW GRAPH</span>
          <div class="intro-step-frame intro-step-2">
            <svg class="intro-step-svg" viewBox="0 0 320 156" fill="none" aria-hidden="true">
              <path d="M48 56L78 24H284L254 56Z" fill="var(--schem-plane)" stroke="var(--schem-border)" stroke-width="1"/>
              <path d="M36 128L74 84H292L254 128Z" fill="var(--schem-plane)" stroke="var(--schem-border)" stroke-width="1"/>
              <line x1="90" y1="112" x2="140" y2="96" stroke="var(--schem-dim)" stroke-width="1"/>
              <line x1="140" y1="96" x2="196" y2="100" stroke="var(--schem-dim)" stroke-width="1"/>
              <line x1="140" y1="96" x2="168" y2="118" stroke="var(--schem-dim)" stroke-width="1"/>
              <line x1="226" y1="114" x2="264" y2="114" stroke="var(--schem-dim)" stroke-width="1"/>
              <line x1="246" y1="100" x2="264" y2="114" stroke="var(--schem-dim)" stroke-width="1"/>
              <line x1="88" y1="40" x2="196" y2="40" stroke="var(--hnsw)" stroke-width="1.8"/>
              <line x1="196" y1="40" x2="196" y2="100" stroke="var(--hnsw)" stroke-width="1.5" stroke-dasharray="3 3"/>
              <path d="M196 100L226 114L246 100" stroke="var(--hnsw)" stroke-width="1.8"/>
              <circle cx="136" cy="44" r="2.5" fill="var(--schem-dim)"/>
              <circle cx="250" cy="36" r="2.5" fill="var(--schem-dim)"/>
              <circle cx="90" cy="112" r="2.5" fill="var(--schem-dim)"/>
              <circle cx="140" cy="96" r="2.5" fill="var(--schem-dim)"/>
              <circle cx="168" cy="118" r="2.5" fill="var(--schem-dim)"/>
              <circle cx="264" cy="114" r="2.5" fill="var(--schem-dim)"/>
              <circle cx="88" cy="40" r="3.5" fill="var(--hnsw)"/>
              <circle cx="196" cy="40" r="3.5" fill="var(--hnsw)"/>
              <circle cx="196" cy="100" r="3.5" fill="var(--hnsw)"/>
              <circle cx="226" cy="114" r="3.5" fill="var(--hnsw)"/>
              <circle cx="246" cy="100" r="4" fill="var(--hnsw)"/>
              <text x="20" y="43" font-family="var(--mono)" font-size="10" fill="var(--schem-anno)">L<tspan font-size="7.5" dy="2">1</tspan></text>
              <text x="20" y="109" font-family="var(--mono)" font-size="10" fill="var(--schem-anno)">L<tspan font-size="7.5" dy="2">0</tspan></text>
              <text x="74" y="17" font-family="var(--mono)" font-size="10" fill="var(--schem-anno)">entry</text>
              <text x="260" y="144" font-family="var(--mono)" font-size="10" fill="var(--schem-anno)">ef = 32</text>
            </svg>
          </div>
          <div class="intro-step-meta intro-step-2">
            <p class="intro-step-title">Layered neighbor traversal</p>
            <p class="intro-step-desc">Steers coarse to fine without full scan</p>
          </div>

          <svg class="intro-flow-arrow intro-flow-arrow-2" viewBox="0 0 28 16" fill="none" aria-hidden="true">
            <path d="M2 8H24" stroke="var(--border)" stroke-width="1.5"/>
            <path d="M18 3l7 5-7 5" stroke="var(--accent-ink)" stroke-width="1.5"/>
          </svg>

          <span class="intro-step-kicker intro-step-3">03 &middot; NEAREST NEIGHBORS</span>
          <div class="intro-step-frame intro-step-3">
            <svg class="intro-step-svg" viewBox="0 0 320 156" fill="none" aria-hidden="true">
              <circle cx="154" cy="78" r="24" stroke="var(--schem-border)" stroke-width="1" stroke-dasharray="3 3"/>
              <circle cx="154" cy="78" r="44" stroke="var(--schem-border)" stroke-width="1" stroke-dasharray="3 3"/>
              <circle cx="154" cy="78" r="62" stroke="var(--accent-ink)" stroke-opacity="0.55" stroke-width="1.2"/>
              <line x1="154" y1="78" x2="136" y2="62" stroke="var(--accent-ink)" stroke-opacity="0.55" stroke-width="1"/>
              <line x1="154" y1="78" x2="188" y2="64" stroke="var(--accent-ink)" stroke-opacity="0.55" stroke-width="1"/>
              <line x1="154" y1="78" x2="168" y2="114" stroke="var(--accent-ink)" stroke-opacity="0.55" stroke-width="1"/>
              <circle cx="54" cy="36" r="2.5" fill="var(--schem-dim)"/>
              <circle cx="68" cy="124" r="2.5" fill="var(--schem-dim)"/>
              <circle cx="256" cy="40" r="2.5" fill="var(--schem-dim)"/>
              <circle cx="248" cy="122" r="2.5" fill="var(--schem-dim)"/>
              <circle cx="136" cy="62" r="3.5" fill="var(--accent-ink)"/>
              <circle cx="188" cy="64" r="3.5" fill="var(--accent-ink)"/>
              <circle cx="168" cy="114" r="3.5" fill="var(--accent-ink)"/>
              <circle cx="154" cy="78" r="4" fill="#7fd579"/>
              <text x="143" y="88" font-family="var(--mono)" font-size="10" fill="var(--schem-anno)">q</text>
              <text x="119" y="57" font-family="var(--mono)" font-size="10" fill="var(--schem-anno)">d<tspan font-size="7.5" dy="2">1</tspan></text>
              <text x="195" y="64" font-family="var(--mono)" font-size="10" fill="var(--schem-anno)">d<tspan font-size="7.5" dy="2">2</tspan></text>
              <text x="174" y="119" font-family="var(--mono)" font-size="10" fill="var(--schem-anno)">d<tspan font-size="7.5" dy="2">3</tspan></text>
              <text x="206" y="34" font-family="var(--mono)" font-size="10" fill="var(--schem-anno)">r<tspan font-size="7.5" dy="2">k</tspan></text>
            </svg>
          </div>
          <div class="intro-step-meta intro-step-3">
            <p class="intro-step-title">Top-k ranked by SIMD distance</p>
            <p class="intro-step-desc">Flat exact, HNSW, or PQ with re-rank</p>
          </div>
        </div>
      </section>

      <section class="intro-figures-band" aria-label="Measured baselines">
        <div class="intro-figures">
          <div class="intro-fig"><b>0.9528</b><span>Recall@10 (ef=32)</span></div>
          <div class="intro-fig is-hnsw"><b>0.179 ms</b><span>HNSW mean latency</span></div>
          <div class="intro-fig"><b>128</b><span>Vector dimensions</span></div>
          <div class="intro-fig is-pass"><b>303</b><span>Passing Java tests</span></div>
        </div>
        <p class="intro-shared-note">Recorded on one laptop, SIFT 100k (Java 25, 256-bit AVX2).</p>
      </section>
    </div>

    <div class="intro-signal-band" aria-label="Open interactive workspace">
      <section class="intro-wrap intro-closing">
        <div>
          <h2>Inspect the live indexes.</h2>
          <p>Compare Flat, HNSW, and Product Quantization on 100,000 vectors, inspect recall sweeps, or crash-test the write-ahead log.</p>
        </div>
        <button type="button" class="intro-btn intro-btn-signal" data-nav="search">Open Console</button>
      </section>
    </div>

    <div class="intro-wrap">
      <footer class="intro-footer">
        <span>VEXLITH &middot; Single-Node Vector Database</span>
        <span>Pujit Balanthiran &middot; <a href="${ghHref}" target="_blank" rel="noopener noreferrer">github.com/pujit23/strata23</a></span>
      </footer>
    </div>`;

  document.getElementById('intro-brand-slot').append(...[...document.querySelector('.rail-brand').children].map((n) => n.cloneNode(true)));
  document.getElementById('intro-btn-theme').append(...[...document.getElementById('btn-theme').children].map((n) => n.cloneNode(true)));
  document.getElementById('intro-btn-theme').addEventListener('click', onToggleTheme);
  root.querySelectorAll('[data-nav]').forEach((btn) => btn.addEventListener('click', () => onNavigate(btn.dataset.nav)));
}
