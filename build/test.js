#!/usr/bin/env node
/* Static release checks for ajaywagh.com. Usage: node build/test.js [siteRoot]  (default: repository root) */
'use strict';
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const BASE = 'https://ajaywagh.com';
const results = []; let fail = 0;
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); if (!ok) fail++; };
const exists = p => { const f = path.join(ROOT, decodeURIComponent(p.split(/[?#]/)[0])); return fs.existsSync(f) && (fs.statSync(f).isFile() || fs.existsSync(path.join(f, 'index.html'))); };

const pages = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (['build', 'node_modules', '.git', '.github'].includes(f)) continue; if (fs.statSync(p).isDirectory()) walk(p); else if (f === 'index.html') pages.push(p); } })(ROOT);
const titles = {}, descs = {};
for (const file of pages) {
  const rel = '/' + path.relative(ROOT, path.dirname(file)).replace(/\\/g, '/'); const route = rel === '/' ? '/' : rel + '/';
  const html = fs.readFileSync(file, 'utf8'); const d = new JSDOM(html).window.document;
  const robots = d.querySelector('meta[name=robots]')?.content || '';
  const t = d.title, desc = d.querySelector('meta[name=description]')?.content || '';
  check(`${route} title 10–65 chars`, t.length >= 10 && t.length <= 65, `${t.length}: ${t}`);
  check(`${route} description 70–160 chars`, desc.length >= 70 && desc.length <= 160, String(desc.length));
  (titles[t] = titles[t] || []).push(route); (descs[desc] = descs[desc] || []).push(route);
  check(`${route} exactly one H1 in main`, d.querySelectorAll('main h1').length === 1, String(d.querySelectorAll('main h1').length));
  const canon = d.querySelector('link[rel=canonical]')?.href;
  check(`${route} self-referencing canonical`, canon === BASE + route, canon);
  const ld = [...d.querySelectorAll('script[type="application/ld+json"]')];
  let ldok = ld.length > 0; let types = [];
  for (const s of ld) { try { const j = JSON.parse(s.textContent); types = (j['@graph'] || [j]).map(x => x['@type']); } catch (e) { ldok = false; } }
  check(`${route} JSON-LD parses`, ldok, types.join(','));
  if (route !== '/') check(`${route} BreadcrumbList`, types.includes('BreadcrumbList') && !!d.querySelector('nav.breadcrumbs'));
  check(`${route} header/footer data-nosnippet`, d.querySelector('header.top')?.hasAttribute('data-nosnippet') && d.querySelector('footer.footer')?.hasAttribute('data-nosnippet'));
  check(`${route} no legacy /ajaywagh-official/ path`, !html.includes('/ajaywagh-official/'));
  check(`${route} no inline data seed`, !html.includes('window.AW_SEED='));
  const bad = [];
  for (const a of d.querySelectorAll('a[href]')) { const h = a.getAttribute('href'); if (h.startsWith('/') && !h.startsWith('//') && !exists(h)) bad.push(h); if (h.startsWith(BASE)) { const p = h.slice(BASE.length) || '/'; if (!exists(p)) bad.push(h); } }
  for (const el of d.querySelectorAll('img[src],source[src],video[poster],link[href^="/"],script[src]')) { const h = el.getAttribute('src') || el.getAttribute('poster') || el.getAttribute('href'); if (h && h.startsWith('/') && !exists(h)) bad.push(h); }
  check(`${route} internal links and assets resolve`, !bad.length, [...new Set(bad)].join(' '));
  const imgs = [...d.querySelectorAll('main img')];
  check(`${route} images have alt`, imgs.every(i => i.hasAttribute('alt')), imgs.filter(i => !i.hasAttribute('alt')).map(i => i.src).join(' '));
  if (/noindex/.test(robots)) check(`${route} noindex page`, true, robots);
}
for (const [t, r] of Object.entries(titles)) check(`unique title: ${t}`, r.length === 1, r.join(' '));
for (const [t, r] of Object.entries(descs)) check(`unique description (${r[0]})`, r.length === 1, r.join(' '));
// sitemap
const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/g)];
check('sitemap has lastmod on every URL', locs.length === (sm.match(/<loc>/g) || []).length, String(locs.length));
for (const [, loc] of locs) { const p = loc.slice(BASE.length); if (/\.pdf$/.test(p)) { check(`sitemap document exists: ${p}`, fs.existsSync(path.join(ROOT, p))); continue; } const f = path.join(ROOT, p, 'index.html'); const ok = fs.existsSync(f) && !/noindex/.test(fs.readFileSync(f, 'utf8').match(/<meta name="robots" content="([^"]+)"/)?.[1] || ''); check(`sitemap URL is an indexable page: ${p}`, ok); }
const ism = fs.readFileSync(path.join(ROOT, 'image-sitemap.xml'), 'utf8');
for (const [, u] of ism.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)) check(`image sitemap file exists: ${u}`, exists(u.slice(BASE.length)));
// robots, llms, feed, domain files
const robots = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
check('robots.txt allows crawling and lists sitemaps', /Allow: \//.test(robots) && /Sitemap: https:\/\/ajaywagh.com\/sitemap.xml/.test(robots));
{ // every named crawler group may crawl the site root, and /search/ stays crawlable so its noindex is seen
  const groups = robots.split(/\n\s*\n/).filter(g => /User-agent:/i.test(g));
  for (const ua of ['*', 'Googlebot', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'PerplexityBot', 'GPTBot', 'ClaudeBot', 'Google-Extended']) {
    const g = groups.find(x => x.split('\n').some(l => l.trim().toLowerCase() === ('user-agent: ' + ua).toLowerCase()));
    check(`robots.txt names ${ua} and allows /`, !!g && /^Allow: \/$/m.test(g) && !/^Disallow: \/\s*$/m.test(g));
  }
  check('robots.txt does not block /search/', !/^Disallow: \/search/m.test(robots));
}
for (const f of ['CNAME', 'llms.txt', 'llms-full.txt', 'feed.xml', '404.html', '.nojekyll', 'site-data.js', 'app.js', 'style.css']) check(`file present: ${f}`, fs.existsSync(path.join(ROOT, f)));
check('CNAME is ajaywagh.com', fs.readFileSync(path.join(ROOT, 'CNAME'), 'utf8').trim() === 'ajaywagh.com');
check('IndexNow key file present', fs.readdirSync(ROOT).some(f => /^[0-9a-f]{32}\.txt$/.test(f)));
check('llms.txt under 5 KB', fs.statSync(path.join(ROOT, 'llms.txt')).size < 5120, String(fs.statSync(path.join(ROOT, 'llms.txt')).size));
for (const [, u] of fs.readFileSync(path.join(ROOT, 'llms.txt'), 'utf8').matchAll(/\]\((https:\/\/ajaywagh\.com[^)]*)\)/g)) check(`llms.txt link resolves: ${u}`, exists(u.slice(BASE.length) || '/'));
try { new JSDOM(fs.readFileSync(path.join(ROOT, 'feed.xml'), 'utf8'), { contentType: 'text/xml' }); check('feed.xml is well-formed XML', true); } catch (e) { check('feed.xml is well-formed XML', false, e.message); }
const four = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
check('404 page is noindex and has no legacy path', /noindex/.test(four) && !four.includes('/ajaywagh-official/'));
// never-publish list
const banned = []; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (['node_modules', '.git'].includes(f)) continue; if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(docx|pptx|zip)$/i.test(f) || /research|master_prompt/i.test(f)) banned.push(path.relative(ROOT, p)); } })(ROOT);
check('no Word, PowerPoint, zip or research files published', !banned.length, banned.join(' '));
const out = { root: ROOT, pages: pages.length, checks: results.length, failed: fail, results };
fs.writeFileSync(path.join(__dirname, 'test-report.json'), JSON.stringify(out, null, 1));
for (const r of results.filter(r => !r.ok)) console.log('FAIL', r.name, '—', r.detail);
console.log(`${pages.length} pages · ${results.length} checks · ${fail} failed`);
process.exit(fail ? 1 : 0);
