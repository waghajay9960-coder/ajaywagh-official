#!/usr/bin/env node
/*
 * Generates the downloadable briefs in /documents from the built site:
 *   ajay-wagh-executive-capability-brief.pdf (2 pages) and case-brief-<project>.pdf (1 page each).
 * Text-selectable PDFs, set in the site's own fonts. Content comes only from site-data.js and the built pages.
 * Usage (after `node build/build.js`): serve the repo root on :8766, then `node build/briefs.js`.
 * Requires Playwright (not a site dependency).
 */
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const BASE = process.env.BRIEF_BASE || 'http://localhost:8766';
const w = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'site-data.js'), 'utf8'))(w); const D = w.AW_SEED;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const font = f => 'file://' + path.join(ROOT, 'fonts', f);
const MARK = '<svg viewBox="0 0 48 48" width="34" height="34"><rect width="48" height="48" fill="#0B1F3A"/><text x="24" y="31" text-anchor="middle" font-family="Newsreader" font-size="22" letter-spacing="-1.2" fill="#C8A464">AW</text><path d="M12 37h24" stroke="#C8A464" stroke-width="1"/></svg>';
const CSS = `
@font-face{font-family:Newsreader;src:url(${font('newsreader-latin-wght-normal.woff2')});font-weight:200 800}
@font-face{font-family:Newsreader;src:url(${font('newsreader-latin-wght-italic.woff2')});font-weight:200 800;font-style:italic}
@font-face{font-family:Plex;src:url(${font('ibm-plex-sans-latin-400-normal.woff2')});font-weight:400}
@font-face{font-family:Plex;src:url(${font('ibm-plex-sans-latin-600-normal.woff2')});font-weight:600}
@font-face{font-family:Plex;src:url(${font('ibm-plex-sans-latin-ext-400-normal.woff2')});font-weight:400;unicode-range:U+20B9}
@font-face{font-family:Plex;src:url(${font('ibm-plex-sans-latin-ext-600-normal.woff2')});font-weight:600;unicode-range:U+20B9}
@font-face{font-family:'IBM Plex Sans';src:url(${font('ibm-plex-sans-latin-400-normal.woff2')});font-weight:400}
@font-face{font-family:'IBM Plex Sans';src:url(${font('ibm-plex-sans-latin-600-normal.woff2')});font-weight:600}
@font-face{font-family:'IBM Plex Mono';src:url(${font('ibm-plex-mono-latin-500-normal.woff2')});font-weight:500}
@font-face{font-family:Mono;src:url(${font('ibm-plex-mono-latin-500-normal.woff2')});font-weight:500}
@page{size:A4;margin:0}
*{box-sizing:border-box}html,body{margin:0}
body{font:400 9.6pt/1.55 Plex,Arial,sans-serif;color:#0E1A2B;background:#FFFFFF}
.page{width:210mm;height:297mm;padding:15mm 16mm 13mm;position:relative;overflow:hidden;page-break-after:always;background:#FFFFFF}
.page:last-child{page-break-after:auto}
.mast{display:flex;align-items:center;gap:10px;border-bottom:.6pt solid #D5DBE4;padding-bottom:8px;margin-bottom:14px}
.mast b{font:500 13pt/1.1 Newsreader,serif;display:block}.mast small{font:600 6.6pt/1.3 Plex,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#2F5583}
.mast .r{margin-left:auto;text-align:right;font:500 6.8pt/1.5 Plex,sans-serif;letter-spacing:.08em;color:#4A5566;text-transform:uppercase}
.eyebrow{font:500 7pt/1.3 Plex,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#2F5583;margin:0 0 6px}
h1{font:400 25pt/1.08 Newsreader,serif;letter-spacing:-.01em;margin:0 0 8px}
h1 em{color:#2F5583}
h2{font:400 13.5pt/1.2 Newsreader,serif;margin:0 0 6px}
h3{font:600 9.4pt/1.3 Plex,sans-serif;margin:0 0 3px}
p{margin:0 0 7px;color:#3A4556;text-align:justify;hyphens:auto}
.lead{font-size:10.6pt;line-height:1.55;color:#0E1A2B;max-width:150mm}
.band{background:#0B1F3A;color:#F4EFE6;margin:12px -16mm 14px;padding:12px 16mm;display:grid;grid-template-columns:repeat(5,1fr);gap:0}
.band div{padding:2px 10px;border-left:.6pt solid #2A4468}.band div:first-child{padding-left:0;border:0}
.band b{display:block;font:400 15pt/1.1 Newsreader,serif;color:#F4EFE6}.band small{display:block;font:500 6.4pt/1.35 Plex,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#B4BFCB;margin-top:4px}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:12px 18px}
.cols3 p,.cred p{text-align:left}.cols3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px 16px}
.rule{border-top:.6pt solid #D5DBE4;padding-top:9px;margin-top:10px}
.cred{display:grid;grid-template-columns:repeat(4,1fr);gap:0;border-top:.6pt solid #D5DBE4;border-bottom:.6pt solid #D5DBE4;margin:6px 0 4px}
.cred div{padding:7px 8px;border-left:.6pt solid #DDE2E9}.cred div:first-child{border:0;padding-left:0}
.cred b{display:block;font:600 8.6pt/1.3 Plex}.cred small{color:#4A5566;font-size:7.4pt}
.prog{border-top:.6pt solid #D5DBE4;padding-top:8px}
.prog .m{font:500 6.6pt/1.4 Plex,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#2F5583;margin-bottom:3px}
.prog h3{font:400 12pt/1.2 Newsreader,serif;margin-bottom:4px}
.timeline{margin:0;padding:0;list-style:none}
.timeline li{display:grid;grid-template-columns:36mm 1fr;gap:10px;padding:5px 0;border-bottom:.4pt solid #E6EAF0}
.timeline .d{font:500 7pt/1.5 Plex,sans-serif;letter-spacing:.04em;color:#4A5566}
.foot{position:absolute;left:16mm;right:16mm;bottom:9mm;display:flex;justify-content:space-between;font:500 6.6pt/1.4 Plex,sans-serif;letter-spacing:.06em;color:#6B7480;border-top:.6pt solid #D5DBE4;padding-top:6px;text-transform:uppercase}
figure{margin:6px 0 4px}figure svg{width:100%;height:auto;display:block}
figcaption{font-size:7.6pt;color:#4A5566;margin-top:4px}
.kv{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;font-size:8.6pt}.kv dt{font:500 6.8pt/1.6 Plex,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#2F5583}.kv dd{margin:0}
`;
const doc = (title, pages) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><meta name="author" content="Ajay M. Wagh"><style>${CSS}</style></head><body>${pages.join('')}</body></html>`;
const mast = right => `<div class="mast">${MARK}<div><b>Ajay M. Wagh</b><small>Technology Program &amp; Delivery Leadership</small></div><div class="r">${right}</div></div>`;
const foot = (l, r) => `<div class="foot"><span>${l}</span><span>${r}</span></div>`;
const HL = [['17+', 'Years in program and project delivery'], ['₹200+ Cr', 'Program portfolio (~US$21M)'], ['99%+', 'System uptime'], ['Zero', 'SLA penalties'], ['₹9+ Cr', 'OPEX managed (~US$1M)']];
const COMP = [['Program governance', 'Integrated planning, decisions, change, risk and acceptance.'], ['Commercial awareness', 'Contractual obligations, supplier management and cost-impact reviews.'], ['Technology integration', 'AFC, ITS, ITMS, AVLS, PIS, enterprise mobility, system integration.'], ['Service leadership', 'SLA, escalation, incident governance, knowledge transfer and transition.'], ['Stakeholder management', 'Government clients, vendors, cross-functional and field teams.'], ['Operating-model design', 'Distributed service delivery, readiness, continuity and improvement.']];
const CREDS = [['PMP®', 'Project Management Institute · active'], ['PRINCE2® Practitioner', 'AXELOS / APMG · 2014'], ['ITIL® Foundation', 'IT service management'], ['Red Hat RHCSA', 'Red Hat, Inc. · 2009']];

(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const cases = {};
  for (const pr of D.projects) {
    await p.goto(`${BASE}/project/${pr.id}/`, { waitUntil: 'networkidle' });
    cases[pr.id] = await p.evaluate(() => {
      const fig = document.querySelector('.arch-figure');
      const find = h => { const c = [...document.querySelectorAll('#case-content .card')].find(x => x.querySelector('h3')?.textContent.trim() === h); return c ? c.querySelector('p')?.textContent.trim() : '' };
      return { svg: fig ? fig.querySelector('svg').outerHTML : '', cap: fig ? fig.querySelector('figcaption').textContent.replace(/^Figure\s*/, '') : '', challenge: find('Business challenge'), chips: [...document.querySelectorAll('.article-header .chips span')].map(s => s.textContent.trim()).filter(Boolean), geo: (document.querySelector('.article-header .eyebrow')?.textContent || '').trim() };
    });
  }
  const out = path.join(ROOT, 'documents'); fs.mkdirSync(out, { recursive: true });
  const write = async (file, html, title, subject) => {
    const tmp = path.join(require('os').tmpdir(), 'aw-brief.html'); fs.writeFileSync(tmp, html);
    await p.goto('file://' + tmp, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
    await p.pdf({ path: path.join(out, file), format: 'A4', printBackground: true, preferCSSPageSize: true });
    fs.writeFileSync(path.join(out, file + '.meta.json'), JSON.stringify({ title, subject, author: 'Ajay M. Wagh' }));
    console.log('wrote', file);
  };
  // Case briefs
  for (const pr of D.projects) {
    const c = cases[pr.id];
    const html = doc(`${pr.title} — Case brief | Ajay M. Wagh`, [`<section class="page">${mast('Case brief<br>ajaywagh.com/project/' + pr.id + '/')}
<div class="eyebrow">${esc(c.geo)}</div><h1>${esc(pr.title)}</h1>
<dl class="kv"><dt>Role</dt><dd>${esc(pr.role)}</dd>${c.chips.length ? `<dt>Period · note</dt><dd>${esc(c.chips.join(' · '))}</dd>` : ''}</dl>
<div class="cols rule"><div><div class="eyebrow">01 · Problem</div><p>${esc(c.challenge || pr.summary)}</p></div><div><div class="eyebrow">03 · Governance</div><p>${esc(pr.approach)}</p></div></div>
<div class="rule"><div class="eyebrow">02 · Architecture</div><figure>${c.svg}<figcaption>${esc(c.cap)}</figcaption></figure></div>
<div class="cols rule"><div><div class="eyebrow">04 · Outcome</div><p>${esc(pr.outcome)}</p></div><div><div class="eyebrow">Lesson</div><p>${esc(pr.lesson)}</p></div></div>
${foot('Sanitized public summary · figures as reported', 'ajaywagh.com')}</section>`]);
    await write(`case-brief-${pr.id}.pdf`, html, `${pr.title} — Case brief`, 'One-page case brief: problem, architecture, governance, outcome');
  }
  // Executive capability brief
  const pg1 = `<section class="page">${mast('Executive capability brief<br>December 2026')}
<div class="eyebrow">Executive profile</div><h1>Building systems. <em>Moving people.</em></h1>
<p class="lead">${esc(D.profile.intro)}</p>
<p>${esc(D.profile.headline)} · Available for new opportunities, in India and internationally.</p>
<div class="band">${HL.map(h => `<div><b>${esc(h[0])}</b><small>${esc(h[1])}</small></div>`).join('')}</div>
<div class="eyebrow">Core capabilities</div>
<div class="cols3">${COMP.map(c => `<div><h3>${esc(c[0])}</h3><p>${esc(c[1])}</p></div>`).join('')}</div>
<div class="rule"><div class="eyebrow">Credentials</div><div class="cred">${CREDS.map(c => `<div><b>${esc(c[0])}</b><small>${esc(c[1])}</small></div>`).join('')}</div><p style="font-size:7.6pt">Certificates and the PMI registry link are on ajaywagh.com/credentials/. INR to USD at ₹92.55 per US$ (RBI reference rate, 8 Dec 2026), rounded.</p></div>
<div class="rule cols"><div><div class="eyebrow">Recognition</div><ul class="timeline"><li><span class="d">2022</span><span><b>Smart City Award</b> · project-level recognition, Surat AFCS</span></li><li><span class="d">2022–23</span><span><b>NEC Individual Oscar Award</b></span></li><li><span class="d">2025</span><span><b>NEC Team Spot Award</b></span></li></ul></div><div><div class="eyebrow">Leadership philosophy</div><h2 style="font-style:italic;font-size:15pt;margin-top:4px">“Don’t manage tasks. Build trust.”</h2><p>Clear ownership, proactive risk management and measurable outcomes are the foundations of dependable technology programs.</p></div></div>
${foot('Ajay M. Wagh · Executive capability brief', 'Page 1 of 2')}</section>`;
  const pg2 = `<section class="page">${mast('Executive capability brief<br>December 2026')}
<div class="eyebrow">Flagship programs</div>
<div class="cols">${D.projects.map(pr => `<div class="prog"><div class="m">${esc(pr.cat)}</div><h3>${esc(pr.title)}</h3><p>${esc(pr.summary)}</p><p style="font-size:8pt"><b>Role:</b> ${esc(pr.role)}</p></div>`).join('')}</div>
<div class="rule"><div class="eyebrow">Career</div><ul class="timeline">${D.career.map(c => `<li><span class="d">${esc(c.dates)}</span><span><b>${esc(c.role)}</b> · ${esc(c.name)}</span></li>`).join('')}</ul></div>
<div class="rule cols"><div><div class="eyebrow">Contact</div><p>${esc(D.contact.email)}<br>${esc(D.contact.phone.replace(/^\+91/, '+91 '))}<br>linkedin.com/in/ajaywagh-projectmngt<br>ajaywagh.com</p></div><div><div class="eyebrow">Further reading</div><p>One-page case briefs for each program, the full CV and certificates are available at ajaywagh.com/projects/ and ajaywagh.com/cv/.</p></div></div>
${foot('Figures as reported in CV and project sources · no client-confidential detail', 'Page 2 of 2')}</section>`;
  await write('ajay-wagh-executive-capability-brief.pdf', doc('Executive capability brief | Ajay M. Wagh', [pg1, pg2]), 'Ajay M. Wagh — Executive capability brief', 'Program and delivery leadership in smart mobility and digital infrastructure');
  await b.close();
})();
