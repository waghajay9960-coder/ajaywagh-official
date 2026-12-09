# Building ajaywagh.com

The site is static and is served by GitHub Pages from the `main` branch (custom domain in `CNAME`).

## Source of truth

| File | What it holds |
|---|---|
| `site-data.js` | All content: profile, career, projects, articles and storybooks, awards list, testimonials (`window.AW_SEED`) |
| `app.js` | Rendering, page logic, credentials catalogue, diagnostic tool, analytics (consent-based) |
| `style.css` | Styles |
| `build/shell.html` | Header, footer and chat markup shared by all pages |
| `build/routes.json` | Every route, its page type, breadcrumb parents, Person `knowsAbout`, and llms.txt text |
| `certificates/`, `storybooks/`, `media/` | Evidence images, PDFs and photos |

The `<route>/index.html` files, `sitemap.xml`, `image-sitemap.xml`, `feed.xml`, `llms.txt` and `llms-full.txt` are **generated**. Do not edit them by hand.

## Build and test

Requires Node.js 18 or later.

```bash
cd build
npm install            # installs jsdom (pinned)
cd ..
node build/build.js    # renders every route with app.js + site-data.js
node build/test.js     # 580+ static checks; exits non-zero on failure
```

`build/content-hashes.json` remembers each page's content hash, so `lastmod` in the sitemap and the visible "Page last updated" date only change when the page's text actually changes. Set `BUILD_DATE=YYYY-MM-DD` to fix the date used for changed pages.

## Adding content

* New article or storybook: add an entry to `blogs` in `site-data.js`, add its route to `build/routes.json` (type `article` or `storybook`), then build.
* New certificate: put the PDF and JPG in `certificates/`, a 520 px WebP in `certificates/thumbs/`, add the entry to `credentialCatalog` (or the release block in `app.js`), then build.

## Analytics

GA4 and Microsoft Clarity load only after the visitor opts in, only on `https://ajaywagh.com`, and never during the build or in automated browsers (`navigator.webdriver`).

## Edition 03 design layer (Dec 2026)

* Palette, type and components live in the last blocks of `style.css` ("EDITION 03"): ink navy `#0F1C2B`, ivory `#F7F3EC`, champagne gold `#C9A66B` (text-safe `#80602F` on ivory). Fonts are self-hosted in `fonts/` (Newsreader, IBM Plex Sans, IBM Plex Mono; SIL OFL).
* Navigation, credential strip, architecture figures and date formatting are added by the "Edition 03" block at the end of `app.js`; the header and footer markup is in `build/shell.html`.
* Downloadable briefs in `documents/` are generated from the built site: serve the repo root on port 8766, then run `node build/briefs.js` (needs Playwright) and `python3 build/pdfmeta.py` (needs pypdf).
