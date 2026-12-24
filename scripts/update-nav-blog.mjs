/**
 * One-off navigation migration for the Blog launch.
 * - Updates every existing page menu to:
 *     Home -> Services -> Products -> Portfolio -> Blog -> Contact Us
 * - Removes "About Us" from the navigation ONLY (the #about section and any
 *   About content stay untouched).
 * - Adds a Blog link to the footer "Useful Links" column.
 * - Leaves the Products dropdown (Samyoj) intact.
 * Idempotent: running it again makes no changes.
 */
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const PAGES = [
    'index.html',
    'pages/project.html',
    'pages/project-detail.html',
    'pages/privacy-policy.html',
    'pages/terms-of-service.html'
];

function removeAboutItemFromMenus(html) {
    // Remove nav list items that point to #about and are labelled "About Us".
    return html.replace(
        /[ \t]*<li class="menu-item[^"]*">\s*<a href="[^"]*#about"[^>]*>\s*About Us\s*<\/a>\s*<\/li>\r?\n?/g,
        ''
    );
}

/**
 * Find the <ul id="menuId"> ... matching </ul> including nested lists by
 * counting open/close <ul> and </ul> tags (nested Products dropdown).
 */
function replaceMenuBlock(html, menuId, prefix) {
    const openToken = `<ul id="${menuId}"`;
    const start = html.indexOf(openToken);
    if (start === -1) return html;
    const openEnd = html.indexOf('>', start);
    let depth = 1; // we are already inside the opening <ul id="...">
    let pos = openEnd + 1;
    const ulRe = /<\/?ul\b[^>]*>/gi;
    ulRe.lastIndex = pos;
    let end = -1;
    let m;
    while ((m = ulRe.exec(html))) {
        if (m[0].startsWith('</')) {
            depth--;
            if (depth === 0) { end = m.index + m[0].length; break; }
        } else {
            depth++;
        }
    }
    if (end === -1) return html;

    const open = html.slice(start, openEnd + 1);
    const inner = html.slice(openEnd + 1, end);
    const close = html.slice(end - 5, end);
    if (/>\s*Blog\s*<\/a>/.test(inner)) return html; // already has Blog

    const liRegex = /([ \t]*)<li class="menu-item[^"]*">\s*<a href="[^"]*project\.html"[^>]*>\s*Portfolio\s*<\/a>\s*<\/li>/;
    const liMatch = inner.match(liRegex);
    if (!liMatch) {
        console.warn(`  could not find Portfolio item in #${menuId}`);
        return html;
    }
    const indent = liMatch[1];
    const portfolioLi = liMatch[0];
    const blogLi = `\n${indent}<li class="menu-item">\n${indent}    <a href="${prefix}blog.html">Blog</a>\n${indent}</li>`;
    const newInner = inner.replace(portfolioLi, portfolioLi + blogLi);
    return html.slice(0, start) + open + newInner + html.slice(openEnd + 1 + inner.length);
}

function addBlogToFooter(html, prefix) {
    const footer = html.split('ag-footer-1-area').slice(-1)[0] || '';
    if (/>\s*Blog\s*<\/a>/.test(footer)) return html;
    const footerItemRegex = /([ \t]*)<li><a href="[^"]*project\.html">Our Portfolio<\/a><\/li>/;
    return html.replace(footerItemRegex, (match, indent) => {
        return `${match}\n${indent}<li><a href="${prefix}blog.html">Blog</a></li>`;
    });
}

let changed = 0;
for (const rel of PAGES) {
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) {
        console.warn(`skip (missing): ${rel}`);
        continue;
    }
    const prefix = rel.includes('/') ? '../' : '';
    const before = fs.readFileSync(file, 'utf8');
    let after = removeAboutItemFromMenus(before);
    after = replaceMenuBlock(after, 'main-nav', prefix);
    after = replaceMenuBlock(after, 'm-main-nav', prefix);
    after = addBlogToFooter(after, prefix);
    if (after !== before) {
        fs.writeFileSync(file, after, 'utf8');
        changed++;
        console.log(`updated: ${rel}`);
    } else {
        console.log(`unchanged: ${rel}`);
    }
}
console.log(`Done. ${changed} file(s) changed.`);
