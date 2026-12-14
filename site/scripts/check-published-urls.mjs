// Fails the deploy when a page that is live now would be gone from the new
// build: every URL in the live sitemap and every film in the live shelf.json
// must have a page or a redirect in dist/ (run after `npm run build`). A film
// whose title or year changes, or that is removed, needs a line in
// redirects.json. Seven film links 404'd for weeks before this check
// (2026-11, renamed and removed films).
// Exits 1 if any live page would vanish, or if the live site can't be read.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname;
const SITE = 'https://bechdel.joekarlsson.com';

async function fetchLive(path) {
	const response = await fetch(SITE + path, { signal: AbortSignal.timeout(30_000) });
	if (!response.ok) throw new Error(`${SITE}${path} answered ${response.status}`);
	return response.text();
}

const sitemapPaths = [...(await fetchLive('/sitemap.xml')).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const filmPaths = JSON.parse(await fetchLive('/shelf.json')).map((film) => `/films/${film.slug}/`);
const livePaths = [...new Set([...sitemapPaths, ...filmPaths])];
if (sitemapPaths.length < 100 || filmPaths.length < 1000) throw new Error(`The live site lists too few pages to check against: ${sitemapPaths.length} in the sitemap, ${filmPaths.length} films`);

const vanished = livePaths.filter((path) => !existsSync(join(DIST, path, 'index.html')));
if (vanished.length) {
	console.error(`${vanished.length} live pages would be gone after this deploy. Add each to redirects.json:`);
	for (const path of vanished) console.error(`  ${path}`);
	process.exit(1);
}
console.log(`All ${livePaths.length} live pages are still in the build.`);
