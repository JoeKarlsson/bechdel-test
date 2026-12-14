// Checks every page in dist/ (run `npm run build` first). These are the launch
// checklist items that drift: metadata, share images, one h1, the CSP, no
// inline scripts, safe external links, the sitemap, internal links, security.txt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { loadFilms, SITEMAP_FILMS } from '../src/lib/films.mjs';

const DIST = new URL('../dist/', import.meta.url).pathname;
const SITE = 'https://bechdel.joekarlsson.com';

if (!existsSync(DIST)) throw new Error('dist/ is missing: run `npm run build` first');

function htmlFiles(dir) {
	return readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) return htmlFiles(path);
		// Search Console's verification file is .html but not a page
		return name.endsWith('.html') && !/^google[0-9a-f]+\.html$/.test(name) ? [path] : [];
	});
}

// "dist/films/gone-girl-2014/index.html" -> "/films/gone-girl-2014/"
const urlPath = (file) => '/' + relative(DIST, file).replace(/index\.html$/, '').replace(/\.html$/, '');
const meta = (html, attr, key) => html.match(new RegExp(`<meta[^>]*${attr}="${key}"[^>]*content="([^"]*)"`))?.[1] ?? null;
const decode = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

// Old addresses Astro writes as forwarding stubs (redirects.json) aren't pages
const isRedirect = (html) => /<meta http-equiv="refresh"/.test(html);
const pages = htmlFiles(DIST).filter((file) => !isRedirect(readFileSync(file, 'utf8'))).map((file) => {
	const html = readFileSync(file, 'utf8');
	return {
		path: urlPath(file),
		html,
		title: decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? ''),
		description: decode(meta(html, 'name', 'description') ?? ''),
		noindex: /<meta name="robots" content="noindex"/.test(html),
	};
});
const indexable = pages.filter((p) => !p.noindex);

test('every page has the head the launch checklist asks for', () => {
	for (const p of pages) {
		const where = `on ${p.path}`;
		assert.match(p.html, /^<!DOCTYPE html>\s*<html lang="en"[\s>]/i, `lang ${where}`);
		assert.ok(p.title, `title ${where}`);
		assert.ok(p.description && p.description.length <= 160, `description under 160 chars ${where} (${p.description.length})`);
		assert.match(p.html, /<meta http-equiv="Content-Security-Policy"/, `CSP ${where}`);
		assert.equal(meta(p.html, 'name', 'color-scheme'), 'only dark', `color-scheme ${where}`);
		assert.match(p.html, /<meta name="darkreader-lock"/, `darkreader-lock ${where}`);
		assert.equal((p.html.match(/<h1[\s>]/g) ?? []).length, 1, `exactly one h1 ${where}`);
		if (!p.noindex) assert.equal(p.html.match(/<link rel="canonical" href="([^"]*)"/)?.[1], `${SITE}${p.path}`, `canonical ${where}`);

		const image = meta(p.html, 'property', 'og:image');
		assert.ok(image?.startsWith(`${SITE}/`), `absolute og:image ${where}`);
		assert.ok(existsSync(join(DIST, image.slice(SITE.length))), `og:image file exists ${where}: ${image}`);
		assert.ok(meta(p.html, 'property', 'og:image:alt'), `og:image:alt ${where}`);
	}
});

test('no inline scripts, and new-tab links are safe', () => {
	for (const p of pages) {
		for (const tag of p.html.match(/<script\b[^>]*>/gi) ?? []) {
			// JSON data blocks never run; anything else must be an external file
			assert.ok(/type="application\/(ld\+)?json"/.test(tag) || /\ssrc="/.test(tag), `inline script on ${p.path}: ${tag}`);
		}
		for (const a of p.html.match(/<a\b[^>]*target="_blank"[^>]*>/g) ?? []) {
			assert.match(a, /rel="noopener noreferrer"/, `target=_blank without rel on ${p.path}: ${a}`);
		}
	}
});

test('indexable pages have unique titles and descriptions', () => {
	const seen = (key) => {
		const counts = new Map();
		for (const p of indexable) counts.set(p[key], [...(counts.get(p[key]) ?? []), p.path]);
		return [...counts].filter(([, paths]) => paths.length > 1);
	};
	assert.deepEqual(seen('title'), []);
	assert.deepEqual(seen('description'), []);
});

test('titles fit 60 characters, or drop the brand trying', () => {
	const tooLong = indexable.filter((p) => p.title.endsWith(' | Bechdel Script Test') && p.title.length > 60).map((p) => `${p.path}: ${p.title}`);
	assert.deepEqual(tooLong, []);
});

test('every indexable page carries structured data', () => {
	assert.deepEqual(indexable.filter((p) => !p.html.includes('<script type="application/ld+json">')).map((p) => p.path), []);
});

test('the sitemap lists the core pages and the most-searched films, all indexable', () => {
	const xml = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
	const listed = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].slice(SITE.length));
	const indexablePaths = new Set(indexable.map((p) => p.path));
	assert.deepEqual(listed.filter((p) => !indexablePaths.has(p)), [], 'every sitemap URL is indexable');
	const core = ['/', '/films/', '/numbers/', '/about/', '/case-study/', '/privacy/', '/genres/', '/decades/', '/directors/', '/stars/'];
	assert.deepEqual(core.filter((p) => !listed.includes(p)), [], 'every core page is listed');
	const unranked = loadFilms().filter((f) => f.searchRank === Infinity).map((f) => f.title);
	assert.deepEqual(unranked, [], 'every film is in data/search-rank.json (run npm run search-rank)');
	const top = [...loadFilms()].sort((a, b) => a.searchRank - b.searchRank).slice(0, SITEMAP_FILMS).map((f) => `/films/${f.slug}/`);
	assert.deepEqual(listed.filter((p) => !core.includes(p)).sort(), top.sort(), `the top ${SITEMAP_FILMS} films by search rank, nothing else`);
	assert.match(readFileSync(join(DIST, 'robots.txt'), 'utf8'), /Sitemap: https:\/\/bechdel\.joekarlsson\.com\/sitemap\.xml/);
});

test('every internal link and asset resolves to a built file', () => {
	const missing = [];
	for (const p of pages) {
		for (const [, ref] of p.html.matchAll(/(?:href|src|srcset)="([^"]+)"/g)) {
			for (const part of ref.split(',')) {
				const url = part.trim().split(/\s+/)[0];
				if (!url.startsWith('/') || url.startsWith('//')) continue;
				const path = decodeURIComponent(url.split(/[?#]/)[0]);
				const target = path.endsWith('/') ? join(DIST, path, 'index.html') : join(DIST, path);
				if (!existsSync(target)) missing.push(`${p.path} -> ${url}`);
			}
		}
	}
	assert.deepEqual(missing, []);
});

test('security.txt has a contact and won’t expire in the next 30 days', () => {
	const txt = readFileSync(join(DIST, '.well-known/security.txt'), 'utf8');
	assert.match(txt, /^Contact: https:\/\//m);
	const expires = new Date(txt.match(/^Expires: (.+)$/m)[1]);
	const days = (expires - Date.now()) / 86_400_000;
	assert.ok(days > 30, `security.txt expires in ${Math.round(days)} days: renew it`);
});

test('the RSS feed lists the newest 50 films and every page points to it', () => {
	const xml = readFileSync(join(DIST, 'rss.xml'), 'utf8');
	assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>\s*<rss version="2.0"/);
	// Film pages, not the A-to-Z list at /films/
	const films = pages.filter((p) => p.path.startsWith('/films/') && p.path !== '/films/');
	assert.equal((xml.match(/<item>/g) ?? []).length, Math.min(50, films.length));
	for (const p of pages) assert.match(p.html, /<link rel="alternate" type="application\/rss\+xml"[^>]*href="\/rss\.xml"/, `feed link on ${p.path}`);
});

test('the site ships under 20 KB of JavaScript in total', () => {
	const dir = join(DIST, '_astro');
	const bytes = readdirSync(dir)
		.filter((f) => f.endsWith('.js'))
		.reduce((sum, f) => sum + statSync(join(dir, f)).size, 0);
	assert.ok(bytes < 20_000, `${bytes} bytes of JavaScript`);
});

test('no words run into a following link or citation', () => {
	// HTML compression once turned "Share it on\n<a>Bluesky" into "Share it onBluesky"
	const jammed = pages.flatMap((p) => (p.html.match(/[A-Za-z,]<(a|cite|button)[\s>]/g) ?? []).map((m) => `${p.path}: ${m}`));
	assert.deepEqual(jammed, []);
});

test('no page shows a double-escaped character like O&apos;Bannon', () => {
	// OMDB sends some names HTML-escaped; stored as-is, they came out as "O&apos;Bannon" on the page
	const escaped = pages.filter((p) => /&amp;(?:apos|amp|quot|lt|gt|#\d+);/.test(p.html)).map((p) => p.path);
	assert.deepEqual(escaped, []);
});

// GitHub Pages refuses to publish a site over 1 GB; the deploy would fail, not warn
test('the whole site stays under 950 MB, below GitHub Pages’ 1 GB limit', () => {
	const size = (dir) => readdirSync(dir).reduce((sum, name) => {
		const path = join(dir, name);
		const stat = statSync(path);
		return sum + (stat.isDirectory() ? size(path) : stat.size);
	}, 0);
	const bytes = size(DIST);
	assert.ok(bytes < 950_000_000, `${(bytes / 1e6).toFixed(0)} MB in dist/`);
});

test('film pages and the A to Z list stay within their byte budgets', () => {
	const films = pages.filter((p) => p.path.startsWith('/films/') && p.path !== '/films/');
	const heavy = films.filter((p) => Buffer.byteLength(p.html) > 230_000).map((p) => `${p.path}: ${Buffer.byteLength(p.html)} bytes`);
	assert.deepEqual(heavy, []);
	const aToZ = pages.find((p) => p.path === '/films/');
	assert.ok(Buffer.byteLength(aToZ.html) < 950_000, `/films/ is ${Buffer.byteLength(aToZ.html)} bytes`);
});

test('a film page’s backdrop loads first, never lazily', () => {
	for (const p of pages.filter((p) => p.path.startsWith('/films/') && p.path !== '/films/')) {
		const hero = p.html.match(/<img[^>]*class="hero-image[^"]*"[^>]*>/)?.[0];
		if (!hero) continue; // no backdrop: the title leads instead
		assert.match(hero, /fetchpriority="high"/, `hero priority on ${p.path}`);
		assert.doesNotMatch(hero, /loading="lazy"/, `hero not lazy on ${p.path}`);
	}
});

test('every old address in redirects.json forwards to a page that exists', () => {
	const redirects = JSON.parse(readFileSync(new URL('../redirects.json', import.meta.url), 'utf8'));
	for (const [from, to] of Object.entries(redirects)) {
		const stub = readFileSync(join(DIST, from, 'index.html'), 'utf8');
		assert.match(stub, new RegExp(`<meta http-equiv="refresh" content="0;url=${to}">`), from);
		assert.ok(existsSync(join(DIST, to, 'index.html')) && !isRedirect(readFileSync(join(DIST, to, 'index.html'), 'utf8')), `${from} -> ${to}`);
	}
});
