/**
 * WebStarts Blog — static page generator
 * -------------------------------------------------------------------------
 * Reads js/blog-data.js and writes:
 *   - blog.html                 (listing)
 *   - blog/<slug>.html          (one article page per entry, real HTML for SEO)
 *
 * Run: node scripts/build-blog-pages.mjs
 * The generated pages link to the existing theme CSS/JS only, so the design
 * system stays exactly as-is. No new dependencies are required.
 */
import fs from 'fs';
import path from 'path';
import vm from 'vm';

const ROOT = process.cwd();
const DATA_FILE = path.join(ROOT, 'js', 'blog-data.js');
const BLOG_DIR = path.join(ROOT, 'blog');
// Canonical host: the production site serves and 308-redirects to www.webstarts.in,
// so every canonical, hreflang, og:url and schema URL must use the www host.
const SITE = 'https://www.webstarts.in';
const ROOT_PREFIX = '../';

// Load the data file in a sandbox and expose WS_BLOG.
const sandbox = { window: {} };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(DATA_FILE, 'utf8'), sandbox, { filename: 'js/blog-data.js' });
const BLOG = sandbox.WS_BLOG;

if (!BLOG || !Array.isArray(BLOG.articles) || !BLOG.articles.length) {
    throw new Error('No articles found in js/blog-data.js');
}

const FEATURED_SLUG = 'website-vs-web-application';

function esc(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatDate(iso) {
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

function isoToIsoFull(iso) {
    return iso ? iso + 'T09:00:00+05:30' : '';
}

function jsonLd(obj) {
    return '<script type="application/ld+json">\n' + JSON.stringify(obj, null, 2) + '\n</script>';
}

// ---------------------------------------------------------------------------
// Shared HTML skeleton (header + footer copied from existing pages so the
// Blog uses the exact same navigation, buttons and footer as the rest of site)
// ---------------------------------------------------------------------------
function headerBlock(prefix, active) {
    const isBlog = active === 'blog';
    return `        <div class="ag-preloader-1">
            <div class="ag-preloader-1-wrap" role="status" aria-label="Loading Webstarts">
                <div class="ag-preloader-1-core">
                    <svg class="ag-preloader-1-ring" viewBox="0 0 100 100" aria-hidden="true">
                        <circle cx="50" cy="50" r="46"></circle>
                    </svg>
                    <div class="ag-preloader-1-logo">
                        <img src="${prefix}downloaded_images/webstarts-logo.webp" alt="WebStarts logo">
                    </div>
                </div>
                <p class="ag-preloader-1-label">
                    Loading                </p>
            </div>
        </div>
        <div class="wa-back-to-top wa_backToTop">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="injected-svg"
                data-src="${prefix}downloaded_images/app-back-to-top-arrow-4.svg"
                xmlns:xlink="http://www.w3.org/1999/xlink">
                <path d="M8 6.74 11.748 2l3.75 4.74h-3l.001 14.998H11V6.74z"></path>
            </svg>
        </div>
        <header class="ag-header-1-area wa_sticky_header">
            <div class="container">
                <div class="ag-header-1-wrap">
                    <div class="ag-header-1-main">
                        <!-- logo -->
                        <div class="ag-header-1-logo">
                            <a href="${prefix}index.html">
                                <img class="logo_site-size" src="${prefix}downloaded_images/webstarts-logo.webp"
                                    alt="WebStarts logo">
                            </a>
                        </div>
                        <!-- offcanvas-btn -->
                        <button type="button" aria-label="Toggle Navigation Menu"
                            class="ag-offcanvas-btn-1 offcanvas_toggle">
                            <i class="ph ph-list"></i>
                            <i class="ph ph-x"></i>
                        </button>

                        <a href="${prefix}index.html#contact" aria-label="Contact Webstarts" class="ag-pr-btn-1">
                            <span class="icon">
                                <i class="ph ph-arrow-right"></i>
                                <i class="ph ph-arrow-right"></i>
                            </span>
                            <span class="text">
                                Let's Talk </span>
                        </a>
                    </div>

                    <!-- menu -->
                    <div class="ag-header-1-menu">
                        <nav class="ag-main-navigation">
                            <ul id="main-nav" class="nav navbar-nav">
                                <li class="menu-item">
                                    <a href="${prefix}index.html#home">Home</a>
                                </li>
                                <li class="menu-item">
                                    <a href="${prefix}index.html#services">Services</a>
                                </li>
                                <li class="menu-item dropdown">
                                    <a href="${prefix}index.html#portfolio">Products</a>
                                    <ul class="dropdown-menu clearfix">
                                        <li class="menu-item">
                                            <a href="https://samyoj.com/" target="_blank"
                                                rel="noopener noreferrer">Samyoj</a>
                                        </li>
                                    </ul>
                                </li>
                                <li class="menu-item">
                                    <a href="${prefix}pages/project.html">Portfolio</a>
                                </li>
                                <li class="menu-item${isBlog ? ' current-menu-item' : ''}">
                                    <a href="${prefix}blog.html">Blog</a>
                                </li>
                                <li class="menu-item">
                                    <a href="${prefix}index.html#contact">Contact Us</a>
                                </li>
                            </ul>
                        </nav>
                    </div>

                </div>
            </div>
        </header>

        <!-- Mobile Offcanvas Menu -->
        <div class="wa-offcanvas-area offcanvas_box_active lenis lenis-smooth d-xl-none">
            <div class="wa-offcanvas-wrap">
                <div class="wa-offcanvas-top">
                    <a href="${prefix}index.html" class="wa-offcanvas-top-logo" aria-label="Webstarts Home">
                        <img class="logo_site-m-size" src="${prefix}downloaded_images/webstarts-logo.webp"
                            alt="Webstarts logo">
                    </a>
                    <button class="wa-offcanvas-close offcanvas_box_close"
                        aria-label="Close Navigation Menu">
                        <span></span>
                        <span></span>
                    </button>
                </div>

                <nav class="mobile-main-navigation mb-50 d-block d-xxl-none">
                    <ul id="m-main-nav" class="navbar-nav">
                        <li class="menu-item">
                            <a href="${prefix}index.html#home">Home</a>
                        </li>
                        <li class="menu-item">
                            <a href="${prefix}index.html#services">Services</a>
                        </li>
                        <li class="menu-item dropdown">
                            <a href="${prefix}index.html#portfolio">Products</a>
                            <ul class="dropdown-menu clearfix">
                                <li class="menu-item">
                                    <a href="https://samyoj.com/" target="_blank"
                                        rel="noopener noreferrer">Samyoj</a>
                                </li>
                            </ul>
                        </li>
                        <li class="menu-item">
                            <a href="${prefix}pages/project.html">Portfolio</a>
                        </li>
                        <li class="menu-item${isBlog ? ' current-menu-item' : ''}">
                            <a href="${prefix}blog.html">Blog</a>
                        </li>
                        <li class="menu-item">
                            <a href="${prefix}index.html#contact">Contact Us</a>
                        </li>
                    </ul>
                </nav>
            </div>
        </div>
        <div class="wa-overly d-xl-none"></div>`;
}

function footerBlock(prefix) {
    return `<footer class="ag-footer-1-area">
    <div class="container ag-container-1">
        <div class="ag-footer-1-wrap wow slideInUp">
            <div class="ag-footer-1-top">
                <div class="ag-footer-1-widget">
                    <div class="ag-footer-1-brand">
                        <a href="${prefix}index.html"><img class="logo"
                                src="${prefix}downloaded_images/webstarts-logo.webp"
                                alt="WebStarts logo"></a>
                        <p class="ag-p-1 disc">We craft impactful digital experiences that help brands grow globally.</p>
                        <div class="ag-footer-1-social">
                            <a target="_blank" rel="noopener noreferrer"
                                href="https://api.whatsapp.com/send/?phone=918305369467&text&type=phone_number&app_absent=0"
                                aria-label="WhatsApp" class="ag-footer-1-social-link"><i aria-hidden="true" class="fab fa-whatsapp"></i></a>
                            <a target="_blank" rel="noopener noreferrer"
                                href="https://www.linkedin.com/company/webstarts-in/"
                                aria-label="LinkedIn" class="ag-footer-1-social-link"><i aria-hidden="true" class="fab fa-linkedin-in"></i></a>
                            <a target="_blank" rel="noopener noreferrer"
                                href="https://www.instagram.com/webstarts.in?igsh=aWxsdXFmcTZvczMy"
                                aria-label="Instagram" class="ag-footer-1-social-link"><i aria-hidden="true" class="fab fa-instagram"></i></a>
                        </div>
                    </div>
                </div>

                <div class="ag-footer-1-widget">
                    <h4 class="ag-h-1 ag-footer-1-widget-title">
                        Useful Links <span></span>
                        <span></span>
                    </h4>
                    <ul>
                        <li><a href="${prefix}index.html#about">About Us</a></li>
                        <li><a href="${prefix}index.html#services">Services</a></li>
                        <li><a href="${prefix}pages/project.html">Our Portfolio</a></li>
                        <li><a href="${prefix}blog.html">Blog</a></li>
                        <li><a href="${prefix}index.html#contact">Contact Us</a></li>
                    </ul>
                </div>
                <div class="ag-footer-1-widget">
                    <h4 class="ag-h-1 ag-footer-1-widget-title">
                        Services <span></span>
                        <span></span>
                    </h4>
                    <ul>
                        <li><a href="${prefix}index.html#services">Website Development</a></li>
                        <li><a href="${prefix}index.html#services">Mobile App Development</a></li>
                        <li><a href="${prefix}index.html#services">AI &amp; Automation</a></li>
                        <li><a href="${prefix}index.html#services">UI &amp; UX Design</a></li>
                        <li><a href="${prefix}index.html#services">SEO Optimization</a></li>
                    </ul>
                </div>
                <!-- contact info -->
                <div class="ag-footer-1-widget">
                    <h4 class="ag-h-1 ag-footer-1-widget-title">
                        Contact Info <span></span>
                        <span></span>
                    </h4>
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
                        <h4 class="ag-h-1 title">
                            Still not sure? <br> Book a free <span>discovery call.</span>
                        </h4>
                        <p class="ag-p-1 disc">
                            Learn more about how we work and how we can help you &amp; your business take the next step.
                        </p>
                        <div class="btn-wrap">
                            <a href="${prefix}index.html#contact" aria-label="Schedule Call" class="ag-pr-btn-2">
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
                <p class="ag-p-1 copyright">Copyright © 2026 <a href="${prefix}index.html">WebStarts LLP</a>.</p>
                <p class="ag-p-1 rights">
                    <a href="${prefix}pages/privacy-policy.html" style="color: inherit; margin-right: 15px;">Privacy Policy</a>
                    <a href="${prefix}pages/terms-of-service.html" style="color: inherit; margin-right: 15px;">Terms of Service</a>
                    All rights reserved.
                </p>
            </div>
        </div>
    </div>
    <h3 class="ag-footer-1-watermark wow slideInUp" data-wow-duration="1s">
        WebStarts </h3>
</footer>`;
}

function scriptsBlock(prefix) {
    return `<script id="bootstrap-bundle-js" src="${prefix}downloaded_assets/js/bootstrap.bundle.min.js"></script>
<script defer id="navigation-js" src="${prefix}downloaded_assets/js/navigation.js?v=b68eab0af8"></script>
<script id="gsap-js" src="${prefix}downloaded_assets/js/gsap.min.js"></script>
<script id="SplitText-js" src="${prefix}downloaded_assets/js/SplitText.min.js"></script>
<script id="MotionPathPlugin-js" src="${prefix}downloaded_assets/js/MotionPathPlugin.min.js"></script>
<script id="CustomEase-js" src="${prefix}downloaded_assets/js/CustomEase.min.js"></script>
<script id="ScrollTrigger-js" src="${prefix}downloaded_assets/js/ScrollTrigger.min.js"></script>
<script id="lenis-js" src="${prefix}downloaded_assets/js/lenis.min.js"></script>
<script id="wow-js" src="${prefix}downloaded_assets/js/wow.js"></script>
<script id="main-common-js" src="${prefix}downloaded_assets/js/main-common.js"></script>
<script id="script-js" src="${prefix}downloaded_assets/js/main.js"></script>
<link rel="stylesheet" href="${prefix}downloaded_assets/fonts/phosphor/regular/style.css">
<link rel="stylesheet" href="${prefix}downloaded_assets/fonts/phosphor/fill/style.css">
<script>
/* Safety: force-hide preloader if main.js fails to fire 'load' */
window.setTimeout(function () {
    var p = document.querySelector('.ag-preloader-1');
    if (p && !p.classList.contains('loaded')) { p.style.display = 'none'; }
}, 3000);
</script>`;
}

function commonHead({ title, description, canonical, ogType, ogImage, ogImageAlt, extraHead, prefix, extraStylesheet }) {
    return `<!doctype html>
<html lang="en-IN">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="${esc(description)}" />
    <meta name="geo.region" content="IN-MP" />
    <meta name="geo.placename" content="Indore" />
    <meta name="geo.position" content="22.719568;75.857727" />
    <meta name="ICBM" content="22.719568, 75.857727" />
    <link rel="profile" href="https://gmpg.org/xfn/11">
    <title>${esc(title)}</title>
    <link rel="icon" type="image/svg+xml" href="${prefix}downloaded_images/favicon.svg">
    <link rel="alternate icon" type="image/png" href="${prefix}downloaded_images/favicon.png">
    <link rel="apple-touch-icon" href="${prefix}downloaded_images/favicon.png">
    <link rel="manifest" href="/site.webmanifest">
    <meta name="theme-color" content="#0d0e13" media="(prefers-color-scheme: dark)" />
    <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
    <meta name="color-scheme" content="dark light" />
    <meta name="author" content="WebStarts LLP" />
    <meta name="format-detection" content="telephone=no" />
    <link rel="alternate" hreflang="en-IN" href="${canonical}" />
    <link rel="alternate" hreflang="x-default" href="${canonical}" />
    <!-- Open Graph / Facebook / LinkedIn -->
    <meta property="og:site_name" content="WebStarts" />
    <meta property="og:locale" content="en_IN" />
    <meta property="og:type" content="${ogType}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${ogImage}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${esc(ogImageAlt)}" />
    <!-- Twitter Cards -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:site" content="@webstarts" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${ogImage}" />
    <meta name="twitter:image:alt" content="${esc(ogImageAlt)}" />
    <meta name='robots' content='max-image-preview:large' />
    <link rel="stylesheet" href="${prefix}downloaded_assets/css/google-fonts.css">
    <link rel='stylesheet' id='bootstrap-css' href='${prefix}downloaded_assets/css/bootstrap.min.css' media='all' />
    <link rel='stylesheet' id='aigora-main-css' href='${prefix}downloaded_assets/css/main.css' media='all' />
    <link rel='stylesheet' id='aigora-theme-custom-style-css' href='${prefix}downloaded_assets/css/custom-style.css' media='all' />
    <link rel="stylesheet" href="${prefix}css/ws-blog.css">
    <link rel="stylesheet" href="${prefix}style.css">
${extraStylesheet ? `    <link rel="stylesheet" href="${prefix}${extraStylesheet}">\n` : ''}    <link rel='stylesheet' id='font-awesome-5-all-css' href='${prefix}downloaded_assets/css/all.min.css' media='all' />
    <script id="jquery-core-js" src="${prefix}downloaded_assets/js/jquery.min.js"></script>
    <meta name="generator" content="WebStarts Static Site" />
    <link rel="canonical" href="${canonical}" />
${extraHead}
</head>`;
}

// ---------------------------------------------------------------------------
// Listing page (/blog.html)
// ---------------------------------------------------------------------------
function buildListing() {
    const canonical = `${SITE}/blog`;
    const title = 'WebStarts Blog — Insights on Web, Apps & Business Growth';
    const description = 'Practical articles on web development, custom software, AI automation, mobile apps, e-commerce, SaaS, and UI/UX design from the WebStarts team.';
    const featured = (BLOG.findFeatured && BLOG.findFeatured()) || BLOG.findBySlug(FEATURED_SLUG) || BLOG.articles[0];
    // The grid lists every article so the "All Articles" filter shows all 8.
    // The featured article is also pinned above as a highlight.
    const gridArticles = BLOG.articles;

    const itemList = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'BreadcrumbList',
                itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
                    { '@type': 'ListItem', position: 2, name: 'Blog', item: canonical }
                ]
            },
            {
                '@type': 'Blog',
                '@id': `${canonical}#blog`,
                name: 'WebStarts Blog',
                description,
                url: canonical,
                publisher: { '@type': 'Organization', name: 'WebStarts LLP', url: `${SITE}/` },
                blogPost: BLOG.articles.map((a) => ({
                    '@type': 'BlogPosting',
                    headline: a.title,
                    url: `${SITE}/blog/${a.slug}`,
                    datePublished: a.publishedAt,
                    dateModified: a.updatedAt || a.publishedAt,
                    articleSection: a.category,
                    image: `${SITE}/${a.featuredImage.replace(/^\/+/, '')}`
                }))
            }
        ]
    };

    const filterButtons = BLOG.categories.map((c) => {
        const count = BLOG.categoryCount(c.key);
        return `                    <button type="button" class="ws-blog-filter${c.key === 'all' ? ' is-active' : ''}" data-filter="${c.key}" aria-pressed="${c.key === 'all' ? 'true' : 'false'}">
                        <span>${esc(c.label)}</span>
                        <span class="count">${count}</span>
                    </button>`;
    }).join('\n');

    const cards = gridArticles.map((a) => `                    <article class="ws-blog-card" data-category="${(a.categories || [a.categoryKey]).join(' ')}" data-search="${esc((a.title + ' ' + a.excerpt + ' ' + a.category + ' ' + (a.secondaryKeywords || []).join(' ')).toLowerCase())}">
                        <a class="ws-blog-card-img" href="blog/${a.slug}.html" aria-label="${esc(a.title)}" tabindex="-1" aria-hidden="true">
                            <img src="${a.featuredImage}" alt="${esc(a.imageAlt)}" loading="lazy" decoding="async" width="640" height="400">
                        </a>
                        <span class="ws-blog-card-tag">${esc(a.category)}</span>
                        <div class="ws-blog-card-body">
                            <h3 class="ws-blog-card-title"><a href="blog/${a.slug}.html">${esc(a.title)}</a></h3>
                            <p class="ws-blog-card-desc">${esc(a.excerpt)}</p>
                            <div class="ws-blog-card-foot">
                                <div class="ws-blog-meta">
                                    <span><i class="ph ph-calendar-blank"></i>${formatDate(a.publishedAt)}</span>
                                    <span><i class="ph ph-clock"></i>${a.readingTime} min read</span>
                                </div>
                                <a class="ws-blog-readmore" href="blog/${a.slug}.html">Read More <i class="ph ph-arrow-right"></i></a>
                            </div>
                        </div>
                    </article>`).join('\n');

    const body = `<body class="ws-blog-page">
	<div id="page" class="site site_wrapper">
${headerBlock('', 'blog')}

	<section class="ag-breadcrumb-area wa-p-relative wa-fix" data-mask-image="downloaded_images/breadcrumb.png">
			<div class="ag-breadcrumb-bg-img wa-fix wa-img-cover">
				<img src="downloaded_images/optimised/breadcrumb-img.webp" alt="WebStarts technology banner background" aria-hidden="true">
			</div>
			<div class="container ag-container-1">
				<div class="ag-breadcrumb-wrap">
					<h1 class="ag-breadcrumb-title">
						Blog					</h1>
					<div class="ag-breadcrumb-list">
						<div class="breadcrumb-list"><a href="index.html">Home</a><span>Blog</span></div>
					</div>
				</div>
			</div>
		</section>

		<div class="body-bg-1 bg-default">
	<section class="ws-blog-listing pt-100 pb-100">
		<div class="container ag-container-2">

			<!-- Blog introduction -->
			<div class="ws-blog-head">
				<span class="ws-blog-kicker">WebStarts Insights</span>
				<h2 class="ws-blog-h2">Ideas. Insights. <span>Innovation.</span></h2>
				<p>Practical perspectives on technology, digital growth and building better businesses.</p>
			</div>

			<!-- Featured article -->
			<article class="ws-blog-featured">
				<a class="ws-blog-featured-media" href="blog/${featured.slug}.html" aria-label="${esc(featured.title)}" tabindex="-1" aria-hidden="true">
					<img src="${featured.featuredImage}" alt="${esc(featured.imageAlt)}" width="760" height="520">
				</a>
				<div class="ws-blog-featured-body">
					<span class="ws-blog-label ws-blog-label--solid">${esc(featured.category)}</span>
					<h2 class="ws-blog-featured-title"><a href="blog/${featured.slug}.html">${esc(featured.title)}</a></h2>
					<p class="ws-blog-featured-desc">${esc(featured.excerpt)}</p>
					<div class="ws-blog-meta">
						<span><i class="ph ph-calendar-blank"></i>${formatDate(featured.publishedAt)}</span>
						<span><i class="ph ph-clock"></i>${featured.readingTime} min read</span>
					</div>
					<a class="ws-blog-featured-link" href="blog/${featured.slug}.html">Read Article <i class="ph ph-arrow-right"></i></a>
				</div>
			</article>

			<!-- Category filters -->
			<div class="ws-blog-filters" role="group" aria-label="Filter articles by category">
				<span class="ws-blog-filters-label" aria-hidden="true"><i class="ph ph-funnel"></i></span>
${filterButtons}
			</div>

			<div class="ws-blog-listing-search">
				<form class="ws-blog-search" role="search" onsubmit="return false;">
					<input type="search" id="ws-blog-search" aria-label="Search articles" placeholder="Search articles by title or topic..." autocomplete="off" />
					<button type="button" id="ws-blog-search-btn" aria-label="Search"><i class="ph ph-magnifying-glass"></i></button>
				</form>
			</div>

			<!-- Latest articles -->
			<div class="ws-blog-section-title">
				<h3>Latest Articles</h3>
				<p>Explore our latest thoughts, tips and guides on technology and business growth.</p>
			</div>
			<div class="ws-blog-grid" id="ws-blog-grid">
${cards}
				<div class="ws-blog-empty" id="ws-blog-empty" hidden>
					<p>No articles matched your filters. Try another category or search term.</p>
					<button type="button" class="ws-blog-btn ws-blog-btn--sm" id="ws-blog-reset">Show All Articles <i class="ph ph-arrow-right"></i></button>
				</div>
			</div>

			<!-- Bottom CTA -->
			<div class="ws-blog-cta">
				<div>
					<h2>Ready to Build Something Great?</h2>
					<p>Let's turn your ideas into powerful digital solutions.</p>
				</div>
				<a href="index.html#contact" class="ws-blog-btn">Let's Talk <i class="ph ph-arrow-right"></i></a>
			</div>

		</div>
	</section>
	</div>

${footerBlock('')}
</div>

${scriptsBlock('')}
<script>
(function () {
    var buttons = Array.prototype.slice.call(document.querySelectorAll('.ws-blog-filter'));
    var cards = Array.prototype.slice.call(document.querySelectorAll('#ws-blog-grid .ws-blog-card'));
    var empty = document.getElementById('ws-blog-empty');
    var reset = document.getElementById('ws-blog-reset');
    var searchInput = document.getElementById('ws-blog-search');
    var searchBtn = document.getElementById('ws-blog-search-btn');
    var activeCategory = 'all';

    function applyFilter() {
        var query = (searchInput && searchInput.value || '').trim().toLowerCase();
        var visible = 0;
        cards.forEach(function (card) {
            var cardCats = (card.getAttribute('data-category') || '').split(/\\s+/);
            var catOk = activeCategory === 'all' || cardCats.indexOf(activeCategory) !== -1;
            var searchText = (card.getAttribute('data-search') || card.textContent || '').toLowerCase();
            var queryOk = !query || searchText.indexOf(query) !== -1;
            var show = catOk && queryOk;
            card.hidden = !show;
            if (show) visible++;
        });
        buttons.forEach(function (btn) {
            var active = btn.getAttribute('data-filter') === activeCategory;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        if (empty) empty.hidden = visible > 0;
    }

    buttons.forEach(function (btn) {
        btn.addEventListener('click', function () {
            activeCategory = btn.getAttribute('data-filter');
            applyFilter();
        });
    });
    if (reset) {
        reset.addEventListener('click', function () {
            activeCategory = 'all';
            if (searchInput) searchInput.value = '';
            applyFilter();
        });
    }
    if (searchInput) searchInput.addEventListener('input', applyFilter);
    if (searchBtn && searchInput) searchBtn.addEventListener('click', function () { searchInput.focus(); });

    var params = new URLSearchParams(window.location.search);
    var fromUrl = params.get('category');
    if (fromUrl) {
        var known = buttons.some(function (b) { return b.getAttribute('data-filter') === fromUrl; });
        if (known) activeCategory = fromUrl;
    }
    var qUrl = params.get('q');
    if (qUrl && searchInput) searchInput.value = qUrl;
    applyFilter();
})();
</script>
</body>
</html>
`;

    const html = `${commonHead({
        title,
        description,
        canonical,
        ogType: 'website',
        ogImage: `${SITE}/downloaded_images/webstarts-logo.webp`,
        ogImageAlt: 'WebStarts Blog — Insights on Web, Apps & Business Growth',
        extraHead: jsonLd(itemList),
        prefix: ''
    })}

${body}`;

    fs.writeFileSync(path.join(ROOT, 'blog.html'), html, 'utf8');
    return 'blog.html';
}

// ---------------------------------------------------------------------------
// Article pages (/blog/<slug>.html)
// ---------------------------------------------------------------------------
function buildArticle(article) {
    const canonical = `${SITE}/blog/${article.slug}`;
    const prefix = '../';
    const contentPath = path.join(ROOT, article.contentFile);
    if (!fs.existsSync(contentPath)) {
        throw new Error(`Missing article body file: ${article.contentFile}`);
    }
    const articleBody = fs.readFileSync(contentPath, 'utf8').trim();
    const related = (article.relatedArticles || [])
        .map((slug) => BLOG.findBySlug(slug))
        .filter(Boolean)
        .slice(0, 3);

    const faqHtml = (article.faqs || []).map((f) => `        <div class="ws-blog-faq-item">
            <h3>${esc(f.q)}</h3>
            <p>${esc(f.a)}</p>
        </div>`).join('\n');

    const relatedCards = related.map((r) => `                <article class="ws-blog-card">
                    <a class="ws-blog-card-img" href="${r.slug}.html" aria-label="${esc(r.title)}" tabindex="-1" aria-hidden="true">
                        <img src="${prefix}${r.featuredImage}" alt="${esc(r.imageAlt)}" loading="lazy" decoding="async" width="640" height="400">
                    </a>
                    <span class="ws-blog-card-tag">${esc(r.category)}</span>
                    <div class="ws-blog-card-body">
                        <h3 class="ws-blog-card-title"><a href="${r.slug}.html">${esc(r.title)}</a></h3>
                        <div class="ws-blog-card-foot">
                            <div class="ws-blog-meta">
                                <span><i class="ph ph-clock"></i>${r.readingTime} min read</span>
                            </div>
                            <a class="ws-blog-readmore" href="${r.slug}.html">Read More <i class="ph ph-arrow-right"></i></a>
                        </div>
                    </div>
                </article>`).join('\n');

    const schema = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'BreadcrumbList',
                itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
                    { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE}/blog` },
                    { '@type': 'ListItem', position: 3, name: article.title, item: canonical }
                ]
            },
            {
                '@type': 'BlogPosting',
                '@id': `${canonical}#article`,
                headline: article.title,
                description: article.metaDescription,
                articleSection: article.category,
                keywords: [article.primaryKeyword, ...(article.secondaryKeywords || [])].join(', '),
                inLanguage: 'en-IN',
                url: canonical,
                mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
                datePublished: isoToIsoFull(article.publishedAt),
                dateModified: isoToIsoFull(article.updatedAt || article.publishedAt),
                author: { '@type': 'Organization', name: article.author || 'WebStarts Team', url: `${SITE}/` },
                publisher: {
                    '@type': 'Organization',
                    name: 'WebStarts LLP',
                    url: `${SITE}/`,
                    logo: { '@type': 'ImageObject', url: `${SITE}/downloaded_images/webstarts-logo.webp` }
                },
                image: `${SITE}/${article.featuredImage.replace(/^\/+/, '')}`
            },
            ...(article.faqs && article.faqs.length ? [{
                '@type': 'FAQPage',
                mainEntity: article.faqs.map((f) => ({
                    '@type': 'Question',
                    name: f.q,
                    acceptedAnswer: { '@type': 'Answer', text: f.a }
                }))
            }] : [])
        ]
    };

    const body = `<body class="ws-blog-single">
	<div id="page" class="site site_wrapper">
${headerBlock(prefix, 'blog')}

	<section class="ag-breadcrumb-area wa-p-relative wa-fix" data-mask-image="${prefix}downloaded_images/breadcrumb.png">
			<div class="ag-breadcrumb-bg-img wa-fix wa-img-cover">
				<img src="${prefix}downloaded_images/optimised/breadcrumb-img.webp" alt="WebStarts blog banner background" aria-hidden="true">
			</div>
			<div class="container ag-container-1">
				<div class="ag-breadcrumb-wrap">
					<div class="ag-breadcrumb-title">
						Blog					</div>
					<div class="ag-breadcrumb-list">
						<div class="breadcrumb-list"><a href="${prefix}index.html">Home</a><a href="${prefix}blog.html">Blog</a><span>${esc(article.title)}</span></div>
					</div>
				</div>
			</div>
		</section>

		<div class="body-bg-1 bg-default">
	<section class="ws-blog-article-area pt-90 pb-100">
		<div class="container ag-container-2">
			<div class="ws-blog-article-layout">

				<!-- Main article column -->
				<article class="ws-blog-article-main">
					<span class="ws-blog-label">${esc(article.category)}</span>
					<h1 class="ws-blog-article-title">${esc(article.title)}</h1>
					<p class="ws-blog-article-excerpt">${esc(article.excerpt)}</p>
					<div class="ws-blog-article-meta">
						<span class="ws-blog-author"><i class="ph ph-user-circle"></i>${esc(article.author)}</span>
						<span class="ws-blog-meta"><span><i class="ph ph-calendar-blank"></i>Published ${formatDate(article.publishedAt)}</span></span>
						<span class="ws-blog-meta"><span><i class="ph ph-clock"></i>${article.readingTime} min read</span></span>
					</div>

					<figure class="ws-blog-featured-img">
						<img src="${prefix}${article.featuredImage}" alt="${esc(article.imageAlt)}" width="1200" height="675">
					</figure>

					<div class="ws-blog-prose">
${articleBody}

${article.showInlineFaq === false ? '' : `<div class="ws-blog-faq">
	<h2>Frequently Asked Questions</h2>
${faqHtml}
</div>
`}					</div>

					<div class="ws-blog-article-foot">
						<a class="ws-blog-back" href="${prefix}blog.html"><i class="ph ph-arrow-left"></i> Back to Blog</a>
						<div class="ws-blog-share" aria-label="Share this article">
							<span class="ws-blog-share-label">Share:</span>
							<a href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(canonical)}" target="_blank" rel="noopener noreferrer" aria-label="Share on LinkedIn"><i class="fab fa-linkedin-in"></i></a>
							<a href="https://twitter.com/intent/tweet?url=${encodeURIComponent(canonical)}&amp;text=${encodeURIComponent(article.title)}" target="_blank" rel="noopener noreferrer" aria-label="Share on X"><i class="fab fa-x-twitter"></i></a>
							<a href="https://api.whatsapp.com/send?text=${encodeURIComponent(article.title + ' ' + canonical)}" target="_blank" rel="noopener noreferrer" aria-label="Share on WhatsApp"><i class="fab fa-whatsapp"></i></a>
							<button type="button" id="ws-blog-copy" aria-label="Copy article link"><i class="ph ph-link"></i></button>
						</div>
					</div>
				</article>

				<!-- Sidebar -->
				<aside class="ws-blog-sidebar" aria-label="Blog sidebar">
					<div class="ws-blog-widget">
						<h2 class="ws-blog-widget-title"><i class="ph ph-magnifying-glass"></i>Search articles</h2>
						<form class="ws-blog-search" action="${prefix}blog.html" method="get" role="search">
							<input type="search" name="q" aria-label="Search articles" placeholder="Search articles..." />
							<button type="submit" aria-label="Search"><i class="ph ph-magnifying-glass"></i></button>
						</form>
					</div>

					<div class="ws-blog-widget">
						<h2 class="ws-blog-widget-title"><i class="ph ph-folder-open"></i>Categories</h2>
						<ul class="ws-blog-cats">
							<li><a href="${prefix}blog.html"><span><i class="ph ph-squares-four"></i>All Articles</span><span class="count">${BLOG.articles.length}</span></a></li>
${BLOG.categories.filter((c) => c.key !== 'all').map((c) => `							<li><a href="${prefix}blog.html?category=${c.key}"><span><i class="ph ${c.icon}"></i>${esc(c.label)}</span><span class="count">${BLOG.categoryCount(c.key)}</span></a></li>`).join('\n')}
						</ul>
					</div>

					<div class="ws-blog-consult">
						<h3>Let's Build Something <span>Great Together</span></h3>
						<p>Turn your ideas into powerful digital solutions with WebStarts.</p>
						<a href="${prefix}index.html#contact" class="ws-blog-btn ws-blog-btn--sm">Get a Free Consultation <i class="ph ph-arrow-right"></i></a>
					</div>

					<div class="ws-blog-widget">
						<h2 class="ws-blog-widget-title"><i class="ph ph-article"></i>Recent Articles</h2>
						<ul class="ws-blog-recent">
${BLOG.articles.filter((a) => a.slug !== article.slug).slice(0, 4).map((r) => `							<li>
								<a href="${r.slug}.html">
									<span class="ws-blog-recent-thumb"><img src="${prefix}${r.featuredImage}" alt="${esc(r.imageAlt)}" loading="lazy" decoding="async" width="120" height="90"></span>
									<span class="ws-blog-recent-text">
										<span class="ws-blog-recent-title">${esc(r.title)}</span>
										<span class="ws-blog-recent-date">${formatDate(r.publishedAt)}</span>
									</span>
								</a>
							</li>`).join('\n')}
						</ul>
					</div>
				</aside>

			</div>

			<!-- Related articles -->
			<div class="ws-blog-related">
				<h2 class="ws-blog-related-title">Related Articles</h2>
				<div class="ws-blog-related-grid">
${relatedCards}
				</div>
			</div>

			<!-- CTA -->
			<div class="ws-blog-cta">
				<div>
					<h2>Ready to Grow Your Business?</h2>
					<p>Let's create something amazing together.</p>
				</div>
				<a href="${prefix}index.html#contact" class="ws-blog-btn">Start a Project <i class="ph ph-arrow-right"></i></a>
			</div>
		</div>
	</section>
	</div>

${footerBlock(prefix)}
</div>

${scriptsBlock(prefix)}
<script>
(function () {
    var copyBtn = document.getElementById('ws-blog-copy');
    if (!copyBtn) return;
    copyBtn.addEventListener('click', function () {
        var url = window.location.href;
        function done() {
            copyBtn.classList.add('is-copied');
            copyBtn.innerHTML = '<i class="ph ph-check"></i>';
            setTimeout(function () {
                copyBtn.classList.remove('is-copied');
                copyBtn.innerHTML = '<i class="ph ph-link"></i>';
            }, 1800);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(done, done);
        } else {
            done();
        }
    });
})();
</script>
</body>
</html>
`;

    const html = `${commonHead({
        title: article.seoTitle,
        description: article.metaDescription,
        canonical,
        ogType: 'article',
        ogImage: `${SITE}/${article.featuredImage.replace(/^\/+/, '')}`,
        ogImageAlt: article.imageAlt,
        extraHead: jsonLd(schema),
        prefix,
        extraStylesheet: article.extraStylesheet
    })}

${body}`;

    if (!fs.existsSync(BLOG_DIR)) fs.mkdirSync(BLOG_DIR, { recursive: true });
    fs.writeFileSync(path.join(BLOG_DIR, `${article.slug}.html`), html, 'utf8');
    return `blog/${article.slug}.html`;
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------
const written = [];
written.push(buildListing());
BLOG.articles.forEach((a) => written.push(buildArticle(a)));

// Remove stale article pages that no longer have data
const valid = new Set(BLOG.articles.map((a) => `${a.slug}.html`));
fs.readdirSync(BLOG_DIR).forEach((f) => {
    if (f.endsWith('.html') && !valid.has(f)) {
        fs.unlinkSync(path.join(BLOG_DIR, f));
    }
});

console.log(`Built ${written.length} blog pages:\n  ` + written.join('\n  '));
