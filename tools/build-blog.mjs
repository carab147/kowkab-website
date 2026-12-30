// Turns content/blog/*.md and content/pages/*.md into plain HTML pages,
// and writes sitemap.xml, robots.txt, 404.html and (once a publisher ID is set) ads.txt.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import { marked } from 'marked';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://kowkabmedia.com';
const NAME = 'Kowkab Media Initiative';
const FALLBACK_IMAGE = '/img/icon-512.png';

const settings = JSON.parse(readFileSync(join(ROOT, 'content/blog-settings.json'), 'utf8'));
const pub = String(settings.adsense_publisher_id || '').trim().replace(/^ca-/, '');
if (pub && !/^pub-\d{16}$/.test(pub)) throw new Error(`"${pub}" is not a valid AdSense publisher ID (expected pub- and 16 digits)`);

const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const nice = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const out = (path, text) => {
  const file = join(ROOT, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};
const render = (md) => marked.parse(md)
  .replace(/<table>/g, '<div class="tbl"><table>').replace(/<\/table>/g, '</table></div>')
  .replace(/<a href="https:\/\//g, '<a rel="noopener" href="https://');
const read = (dir) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.md')).map((f) => {
  const { data, content } = matter(readFileSync(join(ROOT, dir, f), 'utf8'));
  for (const k of ['title', 'description']) if (!data[k]) throw new Error(`${dir}/${f}: "${k}" is missing`);
  return { ...data, slug: f.replace(/\.md$/, ''), body: content };
});

function layout({ title, description, path, body, lang = 'en', image, type = 'website', ads = false, index = true, jsonld }) {
  const url = SITE + path;
  const img = SITE + (image || FALLBACK_IMAGE);
  const nav = [['/blog/', 'Blog'], ['/initiative', 'Initiative'], ['/about/', 'About'], ['/contact/', 'Contact']];
  return `<!DOCTYPE html>
<html lang="${esc(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | Kowkab</title>
<meta name="description" content="${esc(description)}">
${index ? `<link rel="canonical" href="${url}">` : '<meta name="robots" content="noindex">'}
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${esc(img)}">
<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
<link rel="icon" type="image/png" sizes="32x32" href="/img/favicon-32.png">
<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&family=Playfair+Display:ital,wght@1,700&display=swap">
<link rel="stylesheet" href="/blog.css">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>\n` : ''}${pub ? `<meta name="google-adsense-account" content="ca-${pub}">\n` : ''}${pub && ads ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${pub}" crossorigin="anonymous"></script>\n` : ''}</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header><div class="pill">
<a class="logo" href="/"><img src="/img/logo-color.png" alt="${NAME} home"></a>
<nav aria-label="Main">${nav.map(([h, t]) => `<a href="${h}"${path.startsWith(h) ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
</div></header>
<main id="main">
${body}
</main>
<footer><div class="wrap">
<img src="/img/logo-onpurple.png" alt="">
<nav aria-label="Footer"><a href="/blog/">Blog</a><a href="/about/">About</a><a href="/contact/">Contact</a><a href="/privacy/">Privacy policy</a></nav>
<p>© ${NAME}</p>
</div></footer>
</body>
</html>
`;
}

const card = (p, i = 1) => `<article class="card">
<a href="/blog/${p.slug}/">${p.cover ? `<img src="${esc(p.cover)}" alt="" width="1200" height="630"${i ? ' loading="lazy"' : ''}>` : ''}
<h2>${esc(p.title)}</h2></a>
<p>${esc(p.description)}</p>
<p class="meta">${esc(p.category || '')}${p.category ? ', ' : ''}${nice(p.date)}</p>
</article>`;

const posts = read('content/blog').filter((p) => !p.draft)
  .map((p) => {
    if (!p.date) throw new Error(`content/blog/${p.slug}.md: "date" is missing`);
    return { lang: 'en', ...p };
  })
  .sort((a, b) => iso(b.date).localeCompare(iso(a.date)) || (a.order ?? 99) - (b.order ?? 99) || a.slug.localeCompare(b.slug));

rmSync(join(ROOT, 'blog'), { recursive: true, force: true });

for (const p of posts) {
  const url = `${SITE}/blog/${p.slug}/`;
  const others = posts.filter((x) => x !== p);
  const more = [...others.filter((x) => x.category === p.category), ...others.filter((x) => x.category !== p.category)].slice(0, 3);
  const updated = p.updated && iso(p.updated) !== iso(p.date) ? `, updated ${nice(p.updated)}` : '';
  const body = `<article class="post">
<p class="meta"><a href="/blog/">Blog</a> / ${esc(p.category || 'Article')}</p>
<h1>${esc(p.title)}</h1>
<p class="meta">By <a href="/about/">${NAME}</a>, ${nice(p.date)}${updated}</p>
${p.cover ? `<img class="cover" src="${esc(p.cover)}" alt="" width="1200" height="630">` : ''}
<div class="text">
${render(p.body)}</div>
<div class="share"><span>Share this article</span>
<a class="btn" rel="noopener" target="_blank" href="https://wa.me/?text=${encodeURIComponent(p.title + ' ' + url)}">WhatsApp</a>
<a class="btn" rel="noopener" target="_blank" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}">LinkedIn</a>
<button class="btn" type="button" data-copy="${url}">Copy link</button></div>
</article>
<section class="wrap more"><h2 class="h">Read next</h2><div class="grid">${more.map(card).join('\n')}</div></section>
<script>
document.querySelector('[data-copy]').addEventListener('click',function(){var b=this;navigator.clipboard.writeText(b.dataset.copy).then(function(){b.textContent='Link copied'},function(){b.textContent=b.dataset.copy})});
</script>`;
  out(`blog/${p.slug}/index.html`, layout({
    title: p.title, description: p.description, path: `/blog/${p.slug}/`, body, lang: p.lang, image: p.cover, type: 'article',
    ads: p.lang === 'en', // AdSense does not support Somali, so Somali articles never carry ad code.
    jsonld: {
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.description,
      datePublished: iso(p.date), dateModified: iso(p.updated || p.date), inLanguage: p.lang, mainEntityOfPage: url,
      image: SITE + (p.cover || FALLBACK_IMAGE),
      author: { '@type': 'Organization', name: NAME, url: SITE + '/about/' },
      publisher: { '@type': 'Organization', name: NAME, logo: { '@type': 'ImageObject', url: SITE + '/img/icon-512.png' } },
    },
  }));
}

out('blog/index.html', layout({
  title: 'Blog: free courses, volunteering and opportunities',
  description: 'Guides for young people on free online courses, UN volunteering, scholarships, fellowships and first jobs.',
  path: '/blog/', image: posts[0]?.cover, ads: true,
  body: `<div class="wrap"><div class="top"><h1>Free ways to learn, volunteer <em>and find work</em></h1>
<p>Guides for young people in Somalia and anywhere else, checked against the official pages.</p></div>
<div class="grid list">${posts.map(card).join('\n')}</div></div>`,
}));

const pages = read('content/pages');
for (const p of pages) {
  out(`${p.slug}/index.html`, layout({
    title: p.title, description: p.description, path: `/${p.slug}/`,
    body: `<article class="post"><h1>${esc(p.title)}</h1>${p.updated ? `<p class="meta">Last updated ${nice(p.updated)}</p>` : ''}<div class="text">\n${render(p.body)}</div></article>`,
  }));
}

out('404.html', layout({
  title: 'Page not found', description: 'This page does not exist.', path: '/404', index: false,
  body: `<article class="post"><h1>We can't find that page</h1><div class="text"><p>The link may be old or mistyped. Try the <a href="/blog/">blog</a> or the <a href="/">home page</a>.</p></div></article>`,
}));

const urls = [['/'], ['/initiative'], ['/blog/', posts[0]?.date], ...posts.map((p) => [`/blog/${p.slug}/`, p.updated || p.date]), ...pages.map((p) => [`/${p.slug}/`, p.updated])];
out('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u, d]) => `<url><loc>${SITE}${u}</loc>${d ? `<lastmod>${iso(d)}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`);
out('robots.txt', `User-agent: *\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);
// Google checks the home page for the account tag, so keep it in step with the setting on the two hand-made pages.
for (const f of ['index.html', 'initiative.html']) {
  const html = readFileSync(join(ROOT, f), 'utf8').replace(/<meta name="google-adsense-account"[^>]*>\n/g, '');
  out(f, pub ? html.replace('</head>', `<meta name="google-adsense-account" content="ca-${pub}">\n</head>`) : html);
}

if (pub) out('ads.txt', `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`);
else if (existsSync(join(ROOT, 'ads.txt'))) rmSync(join(ROOT, 'ads.txt'));

console.log(`Built ${posts.length} articles and ${pages.length} pages. Ads: ${pub ? 'on' : 'off'}.`);
