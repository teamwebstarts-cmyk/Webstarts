/**
 * Generate 19 static case-study pages from the WS_PROJECTS data in
 * pages/project-detail.html. Output: pages/case-studies/<key>.html
 * Run: node scripts/generate-case-studies.mjs
 */
import fs from 'fs';
import path from 'path';
import vm from 'vm';

const ROOT = path.resolve(process.cwd());
const detailSrc = fs.readFileSync(path.join(ROOT, 'pages/project-detail.html'), 'utf8');

// --- extract WS_ORDER + WS_PROJECTS ---
const startIdx = detailSrc.indexOf('var WS_ORDER');
const endIdx = detailSrc.indexOf('</script>', startIdx);
if (startIdx === -1 || endIdx === -1) throw new Error('WS_PROJECTS block not found');
// fake DOM so the trailing loadFromHash()/render() calls in the page script don't crash
const fakeEl = new Proxy(function () { }, {
  get: (t, prop) => (prop === 'classList' ? { add: () => { }, remove: () => { }, toggle: () => { } } : fakeEl),
  set: () => true,
  apply: () => fakeEl,
});
const fakeWin = new Proxy(function () { }, {
  get: (t, prop) => {
    if (prop === 'location') return { hash: '' };
    return fakeEl;
  },
  set: () => true,
  apply: () => fakeEl,
});
const sandbox = { location: fakeWin.location, document: { getElementById: () => fakeEl, createElement: () => fakeEl, querySelectorAll: () => [], addEventListener: () => { } }, window: fakeWin };
new vm.Script(detailSrc.slice(startIdx, endIdx) + '\nthis.WS_ORDER=WS_ORDER;this.WS_PROJECTS=WS_PROJECTS;').runInNewContext(sandbox);
const { WS_ORDER, WS_PROJECTS } = sandbox;
console.log('projects:', WS_ORDER.length);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cleanAsset = (p) => String(p).split('?')[0].split('#')[0];
const asset = (p) => p.replace(/^(\.\.\/)+/, '../../'); // ../downloaded_images/... -> ../../downloaded_images/...
const absUrl = (p) => 'https://webstarts.in/' + asset(cleanAsset(p)).replace(/^(\.\.\/)+/, '');
const eol = '\n';

// dims for width/height on hero + thumbs, read from the repo images
const dimsByBase = {};
let sharp = null;
try { sharp = (await import('sharp')).default; } catch { }
if (sharp) {
  const imagePaths = new Map();
  for (const key of WS_ORDER) {
    const p = WS_PROJECTS[key];
    for (const rel of [p.hero, ...(p.thumbs || [])]) {
      if (!rel) continue;
      const clean = cleanAsset(rel);
      imagePaths.set(path.basename(clean), path.resolve(ROOT, 'pages', clean));
    }
  }
  for (const [base, abs] of imagePaths) {
    try {
      const meta = await sharp(abs).metadata();
      if (meta.width && meta.height) dimsByBase[base] = { w: meta.width, h: meta.height };
    } catch { }
  }
}
const dimOf = (p) => dimsByBase[path.basename(cleanAsset(p))] || null;

function metaDescription(p) {
  const subtitle = String(p.subtitle || '').trim().replace(/[.]+$/, '');
  const overview = String(p.overview || '').trim();
  const full = `${subtitle}. ${overview}`.replace(/\s+/g, ' ');
  if (full.length <= 160) return full;
  const firstSentence = overview.match(/^.*?[.!?](?=\s|$)/);
  if (firstSentence) {
    const candidate = `${subtitle}. ${firstSentence[0]}`.replace(/\s+/g, ' ');
    if (candidate.length <= 160) return candidate;
  }
  return `${subtitle} — WebStarts case study.`;
}

function heroImg(p, eager) {
  const src = asset(p.hero);
  const d = dimOf(src);
  const dim = d ? ` width="${d.w}" height="${d.h}"` : '';
  const loading = eager ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"';
  return `<img src="${src}" alt="${esc(p.name)} hero screenshot"${dim} decoding="async"${loading}>`;
}

function thumbsHtml(p) {
  return (p.thumbs || []).map((t, i) => {
    const src = asset(t);
    const d = dimOf(src);
    const dim = d ? ` width="${d.w}" height="${d.h}"` : '';
    return `<img src="${src}" alt="${esc(p.name)} screenshot ${i + 1}"${dim} decoding="async" loading="lazy" class="ws-thumb${t === p.hero ? ' is-active' : ''}" tabindex="0" role="button">`;
  }).join(eol + '                ');
}

function linksHtml(p) {
  const out = [];
  if (p.cta && p.cta !== '#') {
    out.push(`<a href="${esc(p.cta)}" target="_blank" rel="noopener" class="ws-detail-cta"><i class="ph ph-github-logo"></i> View Repository <span class="arrow">&rarr;</span></a>`);
  }
  if (p.live) {
    const isPlay = p.live.includes('play.google.com');
    const label = p.liveLabel || (isPlay ? 'View on Play Store' : 'Live Site');
    const icon = isPlay ? 'ph ph-google-play-logo' : 'ph ph-arrow-square-out';
    out.push(`<a href="${esc(p.live)}" target="_blank" rel="noopener" class="ws-detail-cta ws-detail-cta-ghost"><i class="${icon}"></i> ${esc(label)} <span class="arrow">&rarr;</span></a>`);
  }
  return out.join(eol + '                    ');
}

function statsHtml(p) {
  return (p.stats || []).map(([k, v]) =>
    `<div class="ws-stat"><span class="ws-stat-v">${esc(v)}</span><span class="ws-stat-k">${esc(k)}</span></div>`
  ).join(eol + '                ');
}

function nextOf(key) {
  const p = WS_PROJECTS[key];
  const nextKey = p.next || WS_ORDER[(WS_ORDER.indexOf(key) + 1) % WS_ORDER.length];
  return { nextKey, next: WS_PROJECTS[nextKey] };
}

const HEADER = (p, key) => `<!doctype html>
<html lang="en-IN">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<meta name="description" content="${esc(metaDescription(p))}" />
	<meta name="keywords" content="${esc(p.name)} case study, ${esc(p.category)}, ${esc(p.stack)}, WebStarts case study, custom software Indore" />
	<meta name="geo.region" content="IN-MP" />
	<meta name="geo.placename" content="Indore" />
	<meta name="geo.position" content="22.719568;75.857727" />
	<meta name="ICBM" content="22.719568, 75.857727" />
	<title>${esc(p.name)} — Case Study | WebStarts</title>
	<link rel="icon" type="image/svg+xml" href="../../downloaded_images/favicon.svg">
	<link rel="alternate icon" type="image/png" href="../../downloaded_images/favicon.png">
	<link rel="apple-touch-icon" href="../../downloaded_images/favicon.png">
	<link rel="manifest" href="/site.webmanifest">
	<meta name="theme-color" content="#0d0e13" media="(prefers-color-scheme: dark)" />
	<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
	<meta name="color-scheme" content="dark light" />
	<meta name="author" content="WebStarts LLP" />
	<meta name="format-detection" content="telephone=no" />
	<link rel="alternate" hreflang="en-IN" href="https://webstarts.in/pages/case-studies/${key}" />
	<link rel="alternate" hreflang="x-default" href="https://webstarts.in/pages/case-studies/${key}" />
	<meta property="og:site_name" content="WebStarts" />
	<meta property="og:locale" content="en_IN" />
	<meta property="og:type" content="article" />
	<meta property="og:url" content="https://webstarts.in/pages/case-studies/${key}" />
	<meta property="og:title" content="${esc(p.name)} — Case Study | WebStarts" />
	<meta property="og:description" content="${esc(p.subtitle)}" />
	<meta property="og:image" content="${absUrl(p.hero)}" />
	<meta property="og:image:alt" content="${esc(p.name)} hero screenshot" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:site" content="@webstarts" />
	<meta name="twitter:title" content="${esc(p.name)} — Case Study | WebStarts" />
	<meta name="twitter:description" content="${esc(p.subtitle)}" />
	<meta name="twitter:image" content="${absUrl(p.hero)}" />
	<meta name="twitter:image:alt" content="${esc(p.name)} hero screenshot" />
	<meta name='robots' content='max-image-preview:large' />
	<meta name="google-site-verification" content="i-zXEoDp-i4CulPtQlCgO8AlvAjIaBdTdEn4ABO9GHA" />

	<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://webstarts.in/" },
        { "@type": "ListItem", "position": 2, "name": "Portfolio", "item": "https://webstarts.in/pages/project" },
        { "@type": "ListItem", "position": 3, "name": "${esc(p.name)}", "item": "https://webstarts.in/pages/case-studies/${key}" }
      ]
    },
    {
      "@type": "CreativeWork",
      "@id": "https://webstarts.in/pages/case-studies/${key}#casestudy",
      "name": "${esc(p.name)}",
      "headline": "${esc(p.name)} — ${esc(p.tag)}",
      "description": "${esc(p.overview)}",
      "url": "https://webstarts.in/pages/case-studies/${key}",
      "image": "${absUrl(p.hero)}",
      "dateCreated": "${esc(p.year)}",
      "inLanguage": "en-IN",
      "creator": { "@id": "https://webstarts.in/#organization" },
      "author": { "@id": "https://webstarts.in/#organization" },
      "publisher": { "@id": "https://webstarts.in/#organization" }
    }
  ]
}
</script>

    <link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@100..800&family=Tomorrow:wght@400;500;600;700;800&display=swap">
    <link rel="stylesheet" id="webstarts-bundle-css" href="../../downloaded_assets/css/bundle-subpage.min.css" media="all" />
	<meta name="generator" content="WebStarts Static Site" />
	<link rel="canonical" href="https://webstarts.in/pages/case-studies/${key}" />
<script defer src="../../downloaded_assets/js/navigation.js"></script></head>
<body class="ws-detail-page">

	<div id="page" class="site site_wrapper">
		<div class="wa-back-to-top wa_backToTop">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="injected-svg"><path d="M8 6.74 11.748 2l3.75 4.74h-3l.001 14.998H11V6.74z"></path></svg>
        </div>

		<header class="ag-header-1-area wa_sticky_header">
    <div class="container">
        <div class="ag-header-1-wrap">
            <div class="ag-header-1-main">
                <div class="ag-header-1-logo">
                    <a href="../../index.html"><img class="logo_site-size" src="../../downloaded_images/optimised/webstarts-logo-header.webp" alt="WebStarts logo" width="320" height="107" decoding="async" loading="eager"></a>
                </div>
                <button type="button" aria-label="Toggle Navigation Menu" class="ag-offcanvas-btn-1 offcanvas_toggle">
                    <i class="ph ph-list"></i><i class="ph ph-x"></i>
                </button>
                <a href="../../index.html#contact" aria-label="Let's Talk — Contact Webstarts" class="ag-pr-btn-1">
                    <span class="icon"><i class="ph ph-arrow-right"></i><i class="ph ph-arrow-right"></i></span>
                    <span class="text">Let's Talk</span>
                </a>
            </div>
            <div class="ag-header-1-menu">
                <nav class="ag-main-navigation">
                    <ul id="main-nav" class="nav navbar-nav">
                        <li class="menu-item"><a href="../../index.html#home">Home</a></li>
                        <li class="menu-item"><a href="../../index.html#about">About Us</a></li>
                        <li class="menu-item"><a href="../../index.html#services">Services</a></li>
                        <li class="menu-item current-menu-item"><a href="../project.html">Portfolio</a></li>
                        <li class="menu-item"><a href="../../blog.html">Blog</a></li>
                        <li class="menu-item"><a href="../../index.html#contact">Contact Us</a></li>
                    </ul>
                </nav>
            </div>
        </div>
    </div>
</header>

		<section class="ag-breadcrumb-area wa-p-relative wa-fix">
			<div class="ag-breadcrumb-bg-img wa-fix wa-img-cover"><img src="../../downloaded_images/optimised/breadcrumb-img.webp" alt="WebStarts Banner Background" aria-hidden="true" width="1600" height="422" decoding="async" loading="eager"></div>
			<div class="container ag-container-1">
				<div class="ag-breadcrumb-wrap">
					<div class="ag-breadcrumb-title">${esc(p.tag)}</div>
					<div class="ag-breadcrumb-list">
						<div class="breadcrumb-list"><a href="../../index.html">Home</a><a href="../project.html">Portfolio</a><span>${esc(p.name)}</span></div>
					</div>
				</div>
			</div>
		</section>
`;

const BODY = (p, key) => `
		<main class="body-bg-1 bg-default">
<section class="ws-detail-area pt-90 pb-100">
    <div class="container ag-container-2">
        <a href="../project.html" class="ws-back-link"><i class="ph ph-arrow-left"></i> Back to Portfolio</a>
        <div class="ws-detail-grid">

            <div class="ws-detail-content">
                <span class="ws-detail-tag">${esc(p.tag)}</span>
                <h1 class="ws-detail-h1">${esc(p.name)}</h1>
                <p class="ws-detail-sub">${esc(p.subtitle)}</p>

                <div class="ws-detail-meta" id="ws-meta">
                    <div class="ws-meta-item"><span class="ws-meta-k">Type</span><span class="ws-meta-v">${esc(p.category)}</span></div>
                    <div class="ws-meta-item"><span class="ws-meta-k">Domain</span><span class="ws-meta-v">${esc(p.domain)}</span></div>
                    <div class="ws-meta-item"><span class="ws-meta-k">Year</span><span class="ws-meta-v">${esc(p.year)}</span></div>
                    <div class="ws-meta-item"><span class="ws-meta-k">Stack</span><span class="ws-meta-v">${esc(p.stack)}</span></div>
                </div>

                <h2 class="ws-detail-h2">Overview</h2>
                <p class="ws-detail-p">${esc(p.overview)}</p>

                <h2 class="ws-detail-h2">What We Built</h2>
                <ul class="ws-feature-list">
${(p.features || []).map((f) => `                    <li><i class="ph ph-check-circle"></i> ${esc(f)}</li>`).join(eol)}
                </ul>

                <h2 class="ws-detail-h2">Tech Stack</h2>
                <div class="ws-detail-tags">
${(p.tech || []).map((t) => `                    <span>${esc(t)}</span>`).join(eol)}
                </div>

                <div class="ws-detail-cta-row">
                    <div class="ws-detail-links">
                    ${linksHtml(p)}
                    </div>
                </div>
            </div>

            <div class="ws-detail-media">
                <div class="ws-detail-main-img">
                    ${heroImg(p, true)}
                </div>
                <div class="ws-detail-thumbs">
                ${thumbsHtml(p)}
                </div>
            </div>

        </div>

        <div class="ws-next-project">
            <span class="ws-next-label">Next Project</span>
            <a href="${nextOf(key).nextKey}.html" class="ws-next-link">
                <span class="ws-next-name">${esc(nextOf(key).next.name)}</span>
                <i class="ph ph-arrow-right"></i>
            </a>
        </div>
    </div>
</section>
</main>
`;

const FOOTER = `
<footer class="ag-footer-1-area">
    <div class="container ag-container-1">
        <div class="ag-footer-1-wrap wow slideInUp">

            <div class="ag-footer-1-top">

                <div class="ag-footer-1-widget">
                    <!-- brand -->
                    <div class="ag-footer-1-brand">
                        <a href="../../index.html"><img class="logo"
                                src="../../downloaded_images/optimised/webstarts-logo.webp"
                                alt="WebStarts logo" width="600" height="200" decoding="async" loading="lazy"></a>
                        <p class="ag-p-1 disc">We craft impactful digital experiences that help brands grow globally.</p>
                        <div class="ag-footer-1-social">
                            <a target="_blank" rel="noopener noreferrer"
                                href="https://api.whatsapp.com/send/?phone=918305369467&text&type=phone_number&app_absent=0"
                                aria-label="WhatsApp" class="ag-footer-1-social-link"><i aria-hidden="true" class="ph ph-whatsapp-logo"></i></a>
                            <a target="_blank" rel="noopener noreferrer"
                                href="https://www.linkedin.com/company/webstarts-in/"
                                aria-label="LinkedIn" class="ag-footer-1-social-link"><i aria-hidden="true" class="ph ph-linkedin-logo"></i></a>
                            <a target="_blank" rel="noopener noreferrer"
                                href="https://www.instagram.com/webstarts.in?igsh=aWxsdXFmcTZvczMy"
                                aria-label="Instagram" class="ag-footer-1-social-link"><i aria-hidden="true" class="ph ph-instagram-logo"></i></a>
                        </div>
                    </div>
                </div>

                <div class="ag-footer-1-widget">
                    <h3 class="ag-h-1 ag-footer-1-widget-title">
                        Useful Links <span></span>
                        <span></span>
                    </h3>
                    <ul>
                        <li><a href="../../index.html#about">About Us</a></li>
                        <li><a href="../../index.html#services">Services</a></li>
                        <li><a href="../project.html">Our Portfolio</a></li>
                        <li><a href="../../blog.html">Blog</a></li>
                        <li><a href="../../index.html#team">Our Team</a></li>
                        <li><a href="../../index.html#contact">Contact Us</a></li>
                    </ul>
                </div>
                <div class="ag-footer-1-widget">
                    <h3 class="ag-h-1 ag-footer-1-widget-title">
                        Services <span></span>
                        <span></span>
                    </h3>
                    <ul>
                        <li><a href="../../index.html#services">Website Development</a></li>
                        <li><a href="../../index.html#services">Mobile App Development</a></li>
                        <li><a href="../../index.html#services">AI &amp; Automation</a></li>
                        <li><a href="../../index.html#services">UI &amp; UX Design</a></li>
                        <li><a href="../../index.html#services">SEO Optimization</a></li>
                    </ul>
                </div>
                <!-- contact info (replaced newsletter) -->
                <div class="ag-footer-1-widget">
                    <h3 class="ag-h-1 ag-footer-1-widget-title">
                        Contact Info <span></span>
                        <span></span>
                    </h3>
                    <ul class="footer-contact-info mt-3" style="list-style: none; padding: 0;">
                        <li class="ag-p-1 mb-2 d-flex align-items-center gap-2">
                            <i class="ph-fill ph-phone-call"
                                style="color: #E94625; font-size: 18px;"></i>
                            <a href="tel:+919303618219" style="color: inherit;">+91 9303618219</a>
                        </li>
                        <li class="ag-p-1 mb-2 d-flex align-items-center gap-2">
                            <i class="ph-fill ph-envelope"
                                style="color: #E94625; font-size: 18px;"></i>
                            <a href="mailto:support@webstarts.in"
                                style="color: inherit;">support@webstarts.in</a>
                        </li>
                        <li class="ag-p-1 d-flex align-items-center gap-2">
                            <i class="ph-fill ph-map-pin"
                                style="color: #E94625; font-size: 18px;"></i>
                            <span>Indore, Madhya Pradesh, India</span>
                        </li>
                    </ul>
                </div>

                <div class="ag-footer-1-widget ag-footer-booking-widget">
                    <div class="ag-faqs-2-booking wa-p-relative wa-fix">
                        <h3 class="ag-h-1 title">
                            Still not sure? <br> Book a free <span>discovery call.</span>
                        </h3>
                        <p class="ag-p-1 disc">
                            Learn more about how we work and how we can help you &amp; your business take the next step.
                        </p>
                        <div class="btn-wrap">
                            <a href="../../index.html#contact" aria-label="Schedule Call" class="ag-pr-btn-2">
                                <span class="icon"><i class="ph ph-plus"></i></span>
                                <span class="text" data-back="Schedule Now" data-front="Schedule Now"></span>
                            </a>
                            <a href="tel:+919303618219" class="ag-p-1 phone-btn">
                                +91 9303618219
                            </a>
                        </div>
                    </div>
                </div>
            </div>

            <div class="ag-footer-1-bottom">
                <p class="ag-p-1 copyright">Copyright © 2026 <a href="../../index.html">WebStarts LLP</a>.</p>
                <p class="ag-p-1 rights">
                    <a href="../privacy-policy.html" style="color: inherit; margin-right: 15px;">Privacy Policy</a>
                    <a href="../terms-of-service.html" style="color: inherit; margin-right: 15px;">Terms of Service</a>
                    All rights reserved.
                </p>
            </div>
        </div>
    </div>
    <h3 class="ag-footer-1-watermark wow slideInUp " data-wow-duration="1s">
        WebStarts </h3>
</footer>
</div>

<script id="ws-idle-js">
/* All runtime JS loads on first user interaction (scroll/click/key) so first paint stays fast. */
(function () {
    var seq = [["jquery-core-js","../../downloaded_assets/js/jquery.min.js"],["bootstrap-bundle-js","../../downloaded_assets/js/bootstrap.bundle.min.js"],["SplitText-js","../../downloaded_assets/js/SplitText.min.js"],["MotionPathPlugin-js","../../downloaded_assets/js/MotionPathPlugin.min.js"],["gsap-js","../../downloaded_assets/js/gsap.min.js"],["CustomEase-js","../../downloaded_assets/js/CustomEase.min.js"],["lenis-js","../../downloaded_assets/js/lenis.min.js"],["wow-js","../../downloaded_assets/js/wow.js"],["ScrollTrigger-js","../../downloaded_assets/js/ScrollTrigger.min.js"],["main-common-js","../../downloaded_assets/js/main-common.js"],["script-js","../../downloaded_assets/js/main.js"]];
    var started = false;
    function loadAll() {
        if (started) return;
        started = true;
        var i = 0;
        (function next() {
            if (i >= seq.length) return;
            var el = document.createElement("script");
            el.id = seq[i][0];
            el.src = seq[i][1];
            el.async = false;
            el.onload = next;
            el.onerror = next;
            (document.body || document.head).appendChild(el);
            i++;
        })();
    }
    ["pointerdown", "keydown", "wheel", "touchstart"].forEach(function (ev) {
        window.addEventListener(ev, loadAll, { once: true, passive: true });
    });
})();
</script>
<script>
(function () {
    var main = document.querySelector('.ws-detail-main-img img');
    var thumbs = Array.prototype.slice.call(document.querySelectorAll('.ws-detail-thumbs .ws-thumb'));
    if (!main || !thumbs.length) return;
    function activate(thumb) {
        main.src = thumb.currentSrc || thumb.src;
        main.alt = thumb.alt.replace(/screenshot \\d+/, 'hero screenshot');
        thumbs.forEach(function (t) { t.classList.toggle('is-active', t === thumb); });
    }
    thumbs.forEach(function (thumb) {
        thumb.addEventListener('click', function () { activate(thumb); });
        thumb.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                activate(thumb);
            }
        });
    });
})();
</script>
</body>

</html>
`;

const outDir = path.join(ROOT, 'pages/case-studies');
fs.mkdirSync(outDir, { recursive: true });

let written = 0;
for (const key of WS_ORDER) {
  const p = WS_PROJECTS[key];
  const html = HEADER(p, key) + BODY(p, key) + FOOTER;
  const file = path.join(outDir, key + '.html');
  fs.writeFileSync(file, html.replace(/\r?\n/g, eol).replace(/^[ \t]+$/gm, ''), 'utf8');
  written++;
}
console.log('written:', written, 'pages ->', path.relative(ROOT, outDir));

/* --- update links in project.html, index.html, project-detail redirector --- */

// project.html: cards link project-detail.html#key -> case-studies/key.html
{
  const f = path.join(ROOT, 'pages/project.html');
  let s = fs.readFileSync(f, 'utf8');
  let n = 0;
  s = s.replace(/href="project-detail\.html#([a-z0-9]+)"/g, (m, key) => {
    if (!WS_PROJECTS[key]) return m;
    n++;
    return `href="case-studies/${key}.html"`;
  });
  fs.writeFileSync(f, s, 'utf8');
  console.log('project.html card links updated:', n);
}

// index.html: pages/project-detail.html#key -> pages/case-studies/key.html
{
  const f = path.join(ROOT, 'index.html');
  let s = fs.readFileSync(f, 'utf8');
  let n = 0;
  s = s.replace(/href="pages\/project-detail\.html#([a-z0-9]+)"/g, (m, key) => {
    if (!WS_PROJECTS[key]) return m;
    n++;
    return `href="pages/case-studies/${key}.html"`;
  });
  fs.writeFileSync(f, s, 'utf8');
  console.log('index.html links updated:', n);
}

// project-detail.html: add hash redirector before </body>
{
  const f = path.join(ROOT, 'pages/project-detail.html');
  let s = fs.readFileSync(f, 'utf8');
  if (!s.includes('ws-hash-redirect')) {
    const redirect = `<script id="ws-hash-redirect">
/* Legacy hash URLs (/pages/project-detail#key) redirect to the static case-study page. */
(function () {
    var key = (location.hash || '').replace('#', '');
    var order = ${JSON.stringify(WS_ORDER)};
    if (!key || order.indexOf(key) === -1) key = order[0];
    location.replace('case-studies/' + key + '.html');
})();
</script>
`;
    s = s.replace(/<\/body>/, redirect + '</body>');
    fs.writeFileSync(f, s, 'utf8');
    console.log('project-detail.html redirector added');
  } else {
    console.log('project-detail.html redirector already present');
  }
}

/* --- sitemap: add case-study entries --- */
{
  const f = path.join(ROOT, 'sitemap.xml');
  let s = fs.readFileSync(f, 'utf8');
  const today = new Date().toISOString().slice(0, 10);
  const entries = WS_ORDER.map((key) => `  <url>
    <loc>https://webstarts.in/pages/case-studies/${key}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`).join('\n');
  if (!s.includes('case-studies')) {
    s = s.replace('</urlset>', entries + '\n</urlset>');
    fs.writeFileSync(f, s, 'utf8');
    console.log('sitemap.xml: 19 case-study entries added');
  } else {
    console.log('sitemap.xml: case-studies already present');
  }
}
await import('./version-assets.mjs');
console.log('PHASE2_GENERATE_DONE');
