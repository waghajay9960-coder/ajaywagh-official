#!/usr/bin/env node
/*
 * Static prerender for ajaywagh.com.
 * Source of truth: app.js (rendering), site-data.js (content), build/shell.html (header/footer/chat markup),
 * build/routes.json (routes, page types, last content change).
 * Output: <route>/index.html for every route, 404.html, sitemap.xml, image-sitemap.xml, feed.xml, llms.txt, llms-full.txt.
 * Usage: npm install (in build/) then: node build/build.js
 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { JSDOM, VirtualConsole, ResourceLoader } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');
const BASE = 'https://ajaywagh.com';
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'routes.json'), 'utf8'));
const shell = fs.readFileSync(path.join(__dirname, 'shell.html'), 'utf8');
const read = f => fs.readFileSync(path.join(ROOT, f));
const ver = f => crypto.createHash('sha256').update(read(f)).digest('hex').slice(0, 10);
const V = { app: ver('app.js'), data: ver('site-data.js'), css: ver('style.css') };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const urlOf = r => BASE + (r === 'home' ? '/' : '/' + r + '/');
const fmtDate = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

global.SEED = null;
function loadSeed() {
  const w = {}; new Function('window', read('site-data.js').toString())(w); return w.AW_SEED;
}
const SEED = loadSeed();

class Loader extends ResourceLoader {
  fetch(u) {
    const url = new URL(u);
    if (url.hostname === 'ajaywagh.com') return Promise.resolve(read(url.pathname.replace(/^\//, '')));
    return null; // no external requests during build
  }
}

function render(route) {
  return new Promise((resolve, reject) => {
    const vc = new VirtualConsole();
    const errors = [];
    vc.on('jsdomError', e => errors.push(e.message));
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>x</title><meta name="description" content=""><meta property="og:title" content=""><meta property="og:description" content=""><meta property="og:url" content=""><meta name="twitter:title" content=""><meta name="twitter:description" content=""><link rel="canonical" href=""></head><body>${shell.replace('<!--MAIN-->', '')}<script>window.AW_PRERENDER=true;window.AW_ROUTE=${JSON.stringify(route)};window.AW_HOSTED=false;window.AW_ROUTED=true;window.AW_PUBLIC=true;window.AW_BASE="${BASE}";</script><script src="/site-data.js"></script><script src="/app.js"></script></body></html>`;
    const dom = new JSDOM(html, {
      url: urlOf(route), runScripts: 'dangerously', resources: new Loader(), pretendToBeVisual: true, virtualConsole: vc,
      beforeParse(w) { w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = function () {}; w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} }); }
    });
    dom.window.addEventListener('load', () => setTimeout(() => {
      try {
        const d = dom.window.document;
        if (errors.length) return reject(new Error(route + ': ' + errors.join('; ')));
        d.querySelectorAll('script,#aw-analytics-choice,#aw-analytics-settings').forEach(n => n.remove());
        const msgs = d.getElementById('messages'); if (msgs) msgs.innerHTML = '';
        d.querySelectorAll('header.top,footer.footer,#chat,#chat-launch').forEach(n => n.setAttribute('data-nosnippet', ''));
        const main = d.getElementById('main');
        main.classList.remove('reveal'); if(!main.className) main.removeAttribute('class');
        resolve({
          title: d.title,
          description: d.querySelector('meta[name="description"]').getAttribute('content'),
          bodyClass: d.body.className,
          body: d.body.innerHTML,
          mainText: main.textContent.replace(/\s+/g, ' ').trim(),
          h1: [...main.querySelectorAll('h1')].map(h => h.textContent.trim()),
          images: [...main.querySelectorAll('img')].map(i => i.getAttribute('src')).filter(s => s && s.startsWith('/')),
          close: () => dom.window.close()
        });
      } catch (e) { reject(e) }
    }, 50));
  });
}

/* ---------- structured data ---------- */
const PERSON_ID = BASE + '/#person', SITE_ID = BASE + '/#website';
function person() {
  const creds = [
    ['Project Management Professional (PMP)', 'Project Management Institute', '2026-07-29', 'pmp'],
    ['PRINCE2 Practitioner', 'AXELOS / APMG International', '2014-08-28', 'prince2-practitioner'],
    ['PRINCE2 Foundation', 'AXELOS / APMG International', '2014-04-23', 'prince2-foundation'],
    ['Red Hat Certified System Administrator (RHCSA)', 'Red Hat, Inc.', '2009-07-30', 'rhcsa']
  ].map(([name, org, date, id]) => ({ '@type': 'EducationalOccupationalCredential', name, credentialCategory: 'Professional certification', dateCreated: date, url: `${BASE}/credentials/#${id}`, recognizedBy: { '@type': 'Organization', name: org } }));
  return {
    '@type': 'Person', '@id': PERSON_ID, name: 'Ajay M. Wagh',
    alternateName: ['Ajay Wagh', 'Ajay Manikrao Wagh', 'अजय वाघ', 'Ajay M Wagh'],
    url: BASE + '/', image: BASE + '/media/ajay-wagh-executive-portrait.webp',
    jobTitle: SEED.profile.headline, description: SEED.profile.intro,
    worksFor: { '@type': 'Organization', name: 'NEC Corporation India Private Limited' },
    alumniOf: { '@type': 'CollegeOrUniversity', name: 'Dr. Babasaheb Ambedkar Marathwada University' },
    nationality: { '@type': 'Country', name: 'India' },
    sameAs: ['https://www.linkedin.com/in/ajaywagh-projectmngt/', 'https://github.com/waghajay9960-coder'],
    award: [
      'NEC Individual Oscar Award (JAS Quarter 2022–23), NEC Corporation India',
      'Whatever It Takes Award (FY 2024), NEC Kudos Recognition Drive',
      'India Smart Cities Awards Contest 2022, Smart City Award (Surat AFCS project, team recognition)'
    ],
    knowsAbout: cfg.knowsAbout.map(k => typeof k === 'string' ? k : { '@type': 'Thing', name: k[0], sameAs: k[1] }),
    hasCredential: creds
  };
}
function crumbs(route, title) {
  if (route === 'home') return null;
  const parts = route.split('/'), items = [['Home', BASE + '/']];
  const parent = cfg.parents[parts[0]];
  if (parts.length > 1 && parent) items.push([parent[1], urlOf(parent[0])]);
  items.push([title.split(' | ')[0], urlOf(route)]);
  return { '@type': 'BreadcrumbList', '@id': urlOf(route) + '#breadcrumb', itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x[0], item: x[1] })) };
}
function graph(r, meta, lastmod) {
  const url = urlOf(r.route), g = [{ '@type': 'WebSite', '@id': SITE_ID, url: BASE + '/', name: 'Ajay M. Wagh | Official Website', inLanguage: 'en', publisher: { '@id': PERSON_ID } }, person()];
  const type = { profile: 'ProfilePage', collection: 'CollectionPage', article: 'WebPage', storybook: 'WebPage', tool: 'WebPage', page: 'WebPage' }[r.type] || 'WebPage';
  const page = { '@type': type, '@id': url + '#webpage', url, name: meta.title, description: meta.description, isPartOf: { '@id': SITE_ID }, inLanguage: 'en', dateModified: lastmod, primaryImageOfPage: meta.images[0] ? { '@type': 'ImageObject', url: BASE + meta.images[0] } : undefined };
  if (r.type === 'profile') page.mainEntity = { '@id': PERSON_ID }; else page.about = { '@id': PERSON_ID };
  const bc = crumbs(r.route, meta.title); if (bc) page.breadcrumb = { '@id': bc['@id'] };
  g.push(page); if (bc) g.push(bc);
  const id = r.route.split('/')[1];
  if (r.type === 'article' || r.type === 'storybook') {
    const b = SEED.blogs.find(x => x.id === id);
    const art = { '@type': 'Article', '@id': url + '#article', headline: b.title.slice(0, 110), description: meta.description, author: { '@id': PERSON_ID }, publisher: { '@id': PERSON_ID }, mainEntityOfPage: { '@id': url + '#webpage' }, inLanguage: 'en', image: b.image ? BASE + '/media/' + b.image : undefined, dateModified: lastmod };
    if (b.date) art.datePublished = b.date;
    if (b.source) art.sameAs = b.source;
    if (r.type === 'storybook') {
      art.genre = 'Illustrated storybook';
      art.associatedMedia = { '@type': 'MediaObject', contentUrl: BASE + '/storybooks/' + b.pdf, encodingFormat: 'application/pdf', name: b.title + ' (PDF)' };
    }
    g.push(art);
  }
  if (r.type === 'tool') g.push({ '@type': 'WebApplication', '@id': url + '#app', name: 'TransitTech Readiness & SLA Risk Diagnostic', applicationCategory: 'BusinessApplication', operatingSystem: 'Any (web browser)', isAccessibleForFree: true, creator: { '@id': PERSON_ID }, url, description: meta.description });
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': g }).replace(/</g, '\\u003c');
}

/* ---------- page assembly ---------- */
function head(r, meta, lastmod) {
  const url = urlOf(r.route), robots = r.noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large';
  const ogType = r.type === 'article' || r.type === 'storybook' ? 'article' : r.type === 'profile' ? 'profile' : 'website';
  const b = (r.type === 'article' || r.type === 'storybook') ? SEED.blogs.find(x => x.id === r.route.split('/')[1]) : null;
  const ogImg = b && b.image ? { u: BASE + '/media/' + b.image, w: 1200, h: b.coverHFull || 675 } : { u: BASE + '/social.png', w: 1200, h: 630 };
  return `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#FFFFFF">` +
    `<title>${esc(meta.title)}</title><meta name="description" content="${esc(meta.description)}"><meta name="robots" content="${robots}"><link rel="canonical" href="${url}">` +
    `<meta name="author" content="Ajay M. Wagh"><meta property="og:site_name" content="Ajay M. Wagh | Official Website"><meta property="og:type" content="${ogType}"><meta property="og:title" content="${esc(meta.title)}"><meta property="og:description" content="${esc(meta.description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${ogImg.u}"><meta property="og:image:width" content="${ogImg.w}"><meta property="og:image:height" content="${ogImg.h}"><meta property="og:locale" content="en_IN">` +
    (b ? `<meta property="article:author" content="${BASE}/about/">${b.date ? `<meta property="article:published_time" content="${b.date}">` : ''}<meta property="article:modified_time" content="${lastmod}">` : '') +
    `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(meta.title)}"><meta name="twitter:description" content="${esc(meta.description)}"><meta name="twitter:image" content="${ogImg.u}">` +
    `<link rel="stylesheet" href="/style.css?v=${V.css}"><link rel="icon" href="/icon.svg"><link rel="manifest" href="/manifest.webmanifest"><link rel="alternate" type="application/rss+xml" title="Ajay M. Wagh — Insights" href="${BASE}/feed.xml">` +
    `<script type="application/ld+json">${graph(r, meta, lastmod)}</script>`;
}
function page(r, meta, lastmod) {
  const body = meta.body.replace('<!--UPDATED-->', `Page last updated: <time datetime="${lastmod}">${fmtDate(lastmod)}</time>`);
  return `<!DOCTYPE html>\n<html lang="en"><head>${head(r, meta, lastmod)}</head><body class="${esc(meta.bodyClass)}">${body}` +
    `<script>window.AW_ROUTE=${JSON.stringify(r.route)};window.AW_HOSTED=false;window.AW_ROUTED=true;window.AW_PUBLIC=true;window.AW_BASE="${BASE}";</script>` +
    `<script src="/site-data.js?v=${V.data}" defer></script><script src="/app.js?v=${V.app}" defer></script></body></html>\n`;
}

function xml(s) { return esc(s).replace(/'/g, '&apos;') }

(async () => {
  const report = [];
  const priorText = fs.existsSync(path.join(__dirname, 'content-hashes.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, 'content-hashes.json'), 'utf8')) : {};
  const hashes = {}, sm = [], img = [];
  for (const r of cfg.routes) {
    const meta = await render(r.route);
    const h = crypto.createHash('sha256').update(meta.title + '\n' + meta.description + '\n' + meta.mainText).digest('hex');
    const prev = priorText[r.route];
    const lastmod = prev && prev.hash === h ? prev.lastmod : (process.env.BUILD_DATE || new Date().toISOString().slice(0, 10));
    hashes[r.route] = { hash: h, lastmod };
    const out = r.route === 'home' ? 'index.html' : r.route + '/index.html';
    fs.mkdirSync(path.dirname(path.join(ROOT, out)), { recursive: true });
    fs.writeFileSync(path.join(ROOT, out), page(r, meta, lastmod));
    if (!r.noindex) {
      sm.push(`<url><loc>${urlOf(r.route)}</loc><lastmod>${lastmod}</lastmod></url>`);
      const imgs = [...new Set(meta.images)].filter(s => /\.(webp|jpg|png)$/.test(s.split('?')[0]));
      if (imgs.length) img.push(`<url><loc>${urlOf(r.route)}</loc>${imgs.slice(0, 1000).map(s => `<image:image><image:loc>${BASE}${xml(s)}</image:loc></image:image>`).join('')}</url>`);
    }
    report.push({ route: r.route, title: meta.title, titleLen: meta.title.length, description: meta.description, descLen: meta.description.length, h1: meta.h1, lastmod, noindex: !!r.noindex, bytes: fs.statSync(path.join(ROOT, out)).size });
    meta.close();
    process.stdout.write('.');
  }
  // Downloadable documents listed in the sitemap (R-067): lastmod follows the file's content hash.
  for (const doc of ['documents/ajay-wagh-cv-project-director-delivery-head.pdf']) {
    const fp = path.join(ROOT, doc);
    if (!fs.existsSync(fp)) continue;
    const h = crypto.createHash('sha256').update(fs.readFileSync(fp)).digest('hex');
    const prev = priorText['/' + doc];
    const lastmod = prev && prev.hash === h ? prev.lastmod : (process.env.BUILD_DATE || new Date().toISOString().slice(0, 10));
    hashes['/' + doc] = { hash: h, lastmod };
    sm.push(`<url><loc>${BASE}/${doc}</loc><lastmod>${lastmod}</lastmod></url>`);
  }
  fs.writeFileSync(path.join(__dirname, 'content-hashes.json'), JSON.stringify(hashes, null, 1) + '\n');
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sm.join('\n')}\n</urlset>\n`);
  fs.writeFileSync(path.join(ROOT, 'image-sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${img.join('\n')}\n</urlset>\n`);

  /* feed: newest first, dated items only */
  const posts = SEED.blogs.filter(b => b.published).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const rfc = d => d ? new Date((d.length === 7 ? d + '-01' : d) + 'T00:00:00Z').toUTCString() : '';
  fs.writeFileSync(path.join(ROOT, 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Ajay M. Wagh — Insights and storybooks</title><link>${BASE}/insights/</link><atom:link href="${BASE}/feed.xml" rel="self" type="application/rss+xml"/><description>Smart city delivery, leadership and transit technology explained by Ajay M. Wagh.</description><language>en</language>${posts.map(b => `<item><title>${xml(b.title)}</title><link>${BASE}/article/${b.id}/</link><guid isPermaLink="true">${BASE}/article/${b.id}/</guid>${b.date ? `<pubDate>${rfc(b.date)}</pubDate>` : ''}<description>${xml(b.summary)}</description></item>`).join('')}</channel></rss>\n`);

  /* llms.txt (short index) and llms-full.txt (facts) */
  const L = cfg.llms;
  const sec = (t, items) => `## ${t}\n` + items.map(([n, u, d]) => `- [${n}](${u.startsWith('http') ? u : BASE + u})${d ? ': ' + d : ''}`).join('\n') + '\n';
  const stories = SEED.blogs.filter(b => b.kind === 'storybook');
  const articles = SEED.blogs.filter(b => b.published && b.kind !== 'storybook');
  const llms = `# Ajay M. Wagh\n\n> ${L.summary}\n\n${L.disambiguation}\n\n` +
    sec('Profile', L.profile) + '\n' +
    sec('Project case studies', SEED.projects.map(p => [p.title, `/project/${p.id}/`, p.summary])) + '\n' +
    sec('Articles', articles.map(b => [b.title, `/article/${b.id}/`, ''])) + '\n' +
    sec('Storybooks', stories.map(b => [b.title, `/article/${b.id}/`, b.summary])) + '\n' +
    sec('Tools', [['Transit readiness & SLA risk diagnostic', '/toolkit/transit-readiness-scorecard/', 'free 15-question self-assessment for AFC, AVLS/PIS and ITMS programmes']]) + '\n' +
    `## Optional\n- [Full fact sheet](${BASE}/llms-full.txt)\n- [Sitemap](${BASE}/sitemap.xml)\n`;
  fs.writeFileSync(path.join(ROOT, 'llms.txt'), llms);
  const full = `# Ajay M. Wagh — fact sheet\n\nLast updated: ${new Date().toISOString().slice(0, 10)}. Source: ${BASE}/\n\n${L.summary}\n\n${L.disambiguation}\n\n## Current role\n${SEED.career[0].role}, ${SEED.career[0].name} (${SEED.career[0].dates}).\n\n## Career\n${SEED.career.map(c => `- ${c.name} · ${c.dates} · ${c.role}`).join('\n')}\n\n## Certifications (certificates shown at ${BASE}/credentials/)\n${L.credentials.map(c => '- ' + c).join('\n')}\n\n## Recognition (${BASE}/gallery/)\n${L.recognition.map(c => '- ' + c).join('\n')}\n\n## Projects\n${SEED.projects.map(p => `- ${p.title} (${p.role}): ${p.summary} ${BASE}/project/${p.id}/`).join('\n')}\n\n## Writing\n${SEED.blogs.filter(b => b.published).map(b => `- ${b.title}${b.date ? ' (' + b.date + ')' : ''}: ${BASE}/article/${b.id}/`).join('\n')}\n\n## Recommendations (published on LinkedIn)\n${SEED.testimonials.map(t => `- ${t.name} (${t.relationship.toLowerCase()}, ${t.date}): "${t.quote}"`).join('\n')}\n\n## Contact\n- LinkedIn: ${SEED.contact.linkedin}\n- Contact page: ${BASE}/connect/\n`;
  fs.writeFileSync(path.join(ROOT, 'llms-full.txt'), full);
  fs.writeFileSync(path.join(__dirname, 'build-report.json'), JSON.stringify(report, null, 1));
  console.log('\nbuilt', report.length, 'pages');
})().catch(e => { console.error(e); process.exit(1) });
