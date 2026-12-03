// Checks every outside link in dist/ (run after `npm run build`). Share intents
// are skipped (they need a signed-in user), and so is IMDb, which refuses
// automated checks (403, 202 or 503 to scripts): it is over half the links,
// and its answer could never fail the check. Sites that rate-limit (429, "too
// many requests": bechdeltest.com after a few deploys in a row) or are briefly
// down (503, "try again later": GitHub, once, on a link that worked a minute
// later) are reported as unverified, not broken.
// Exits 1 if any link is broken.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname;
const SKIP = /bsky\.app\/intent|threads\.net\/intent|reddit\.com\/submit|news\.ycombinator\.com\/submitlink|x\.com\/intent|linkedin\.com\/sharing\/|^https?:\/\/(www\.)?imdb\.com\//;
const TRY_LATER = new Set([429, 503]);
const OWN_HOST = 'bechdel.joekarlsson.com';

const files = (dir) =>
	readdirSync(dir).flatMap((n) => {
		const p = join(dir, n);
		return statSync(p).isDirectory() ? files(p) : n.endsWith('.html') ? [p] : [];
	});

const links = new Map(); // url -> first page that links it
for (const file of files(DIST)) {
	for (const [, href] of readFileSync(file, 'utf8').matchAll(/<a\b[^>]*href="(https?:\/\/[^"]+)"/g)) {
		const url = href.replace(/&amp;/g, '&');
		if (SKIP.test(url) || new URL(url).hostname === OWN_HOST) continue;
		if (!links.has(url)) links.set(url, file.slice(DIST.length));
	}
}

async function check(url) {
	for (const method of ['HEAD', 'GET']) {
		try {
			const res = await fetch(url, { method, redirect: 'follow', signal: AbortSignal.timeout(15_000), headers: { 'User-Agent': 'Bechdel Script Test link check' } });
			if (res.ok) return { ok: true };
			if (method === 'GET') return { ok: false, status: res.status };
		} catch (err) {
			if (method === 'GET') return { ok: false, status: err.name };
		}
	}
}

const broken = [];
const unverified = [];
const queue = [...links.keys()];
await Promise.all(
	Array.from({ length: 8 }, async () => {
		for (let url = queue.shift(); url; url = queue.shift()) {
			const result = await check(url);
			if (result.ok) continue;
			const line = `${url} (${result.status}) on /${links.get(url)}`;
			(TRY_LATER.has(result.status) ? unverified : broken).push(line);
		}
	}),
);

console.log(`Checked ${links.size} outside links`);
if (unverified.length) console.log(`Couldn't verify ${unverified.length} on sites that rate-limit scripts or were briefly down:\n  ${unverified.slice(0, 5).join('\n  ')}${unverified.length > 5 ? '\n  ...' : ''}`);
if (broken.length) {
	console.error(`Broken (${broken.length}):\n  ${broken.join('\n  ')}`);
	process.exit(1);
}
