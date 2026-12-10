// scripts/fix-team-cards.mjs
// Removes Surendra Manjhi and Neha Jain cards from team section
// and cleans up JSON-LD schema.
import fs from 'fs';

let html = fs.readFileSync('index.html', 'utf8');

// ── 1. Replace Row-2 (3-col engineering row) ─────────────────────────────────
// Keep only Nirbhay; widen his card to col-lg-6 col-md-8 so it centres nicely.
const ROW2_START = '<!-- Row 2: Core Engineering & Development Team (3-Column Grid) -->';
const ROW2_REPLACEMENT = `<!-- Row 2: Core Engineering Team -->
                        <div class="row g-4 justify-content-center">
                            <!-- Card 1: Nirbhay Hiwse (Technical Lead & Software Engineer) -->
                            <div class="col-lg-6 col-md-8 col-sm-12">
                                <div class="team-compact-card h-100 wow fadeInUp2" data-wow-delay=".3s">
                                    <div class="compact-img-wrap mb-3">
                                        <img decoding="async" src="downloaded_images/TechnicalHead_nirbhay.jpeg"
                                            alt="Nirbhay Hiwse">
                                        <div class="team-social-overlay">
                                            <a href="https://www.linkedin.com/in/nirbhayhiwse/" target="_blank"
                                                rel="noopener noreferrer" class="team-social-btn linkedin-btn"
                                                aria-label="Nirbhay Hiwse LinkedIn">
                                                <i class="fab fa-linkedin-in"></i>
                                            </a>
                                            <a href="https://github.com/Nir-Bhay" target="_blank"
                                                rel="noopener noreferrer" class="team-social-btn github-btn"
                                                aria-label="Nirbhay Hiwse GitHub">
                                                <i class="fab fa-github"></i>
                                            </a>
                                            <a href="https://www.instagram.com/nirbhay_hiwse/" target="_blank"
                                                rel="noopener noreferrer" class="team-social-btn insta-btn"
                                                aria-label="Nirbhay Hiwse Instagram">
                                                <i class="fab fa-instagram"></i>
                                            </a>
                                        </div>
                                    </div>
                                    <div class="compact-card-body">
                                        <div class="d-flex justify-content-between align-items-center mb-1">
                                            <h5 class="compact-name mb-0">Nirbhay Hiwse</h5>
                                            <span class="compact-icon-sm" style="color: rgba(255,255,255,0.4);"><i
                                                    class="fas fa-code"></i></span>
                                        </div>
                                        <p class="compact-role mb-2">Technical Lead &amp; Software Engineer</p>
                                        <p class="compact-desc">"Leading software engineering across scalable web applications, mobile apps, and intelligent AI automation workflows."</p>
                                    </div>
                                </div>
                            </div>
                        </div>`;

const row2Idx = html.indexOf(ROW2_START);
if (row2Idx === -1) throw new Error('Row-2 marker not found in index.html');

// Find the end of the Row-2 div (closing </div> of the row)
// Walk forward from marker, track div depth
const rowDivStart = html.indexOf('<div', row2Idx);
let depth = 0, pos = rowDivStart, end = -1;
const tagRe = /<\/?div\b[^>]*>/g;
tagRe.lastIndex = rowDivStart;
let m;
while ((m = tagRe.exec(html))) {
  if (m[0].startsWith('</')) {
    depth--;
    if (depth === 0) { end = tagRe.lastIndex; break; }
  } else {
    depth++;
  }
}
if (end === -1) throw new Error('Could not find end of Row-2 div');

html = html.slice(0, row2Idx) + ROW2_REPLACEMENT + html.slice(end);
console.log('✓ Row-2 team cards replaced');

// ── 2. Clean up JSON-LD schema ───────────────────────────────────────────────
const DROP_IDS = new Set([
  'https://webstarts.in/#person-surendra',
  'https://webstarts.in/#person-neha'
]);

html = html.replace(
  /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/,
  (full, open, json, close) => {
    try {
      const data = JSON.parse(json);
      // Deep-filter: drop any object whose @id is in DROP_IDS
      const clean = (node) => {
        if (Array.isArray(node)) {
          return node
            .filter(x => !(x && typeof x === 'object' && DROP_IDS.has(x['@id'])))
            .map(clean);
        }
        if (node && typeof node === 'object') {
          const out = {};
          for (const [k, v] of Object.entries(node)) out[k] = clean(v);
          return out;
        }
        return node;
      };
      const cleaned = clean(data);
      console.log('✓ JSON-LD cleaned');
      return open + '\n' + JSON.stringify(cleaned, null, 2) + '\n' + close;
    } catch (e) {
      console.warn('JSON-LD parse failed, leaving unchanged:', e.message);
      return full;
    }
  }
);

fs.writeFileSync('index.html', html, 'utf8');
console.log('✓ index.html written successfully');
