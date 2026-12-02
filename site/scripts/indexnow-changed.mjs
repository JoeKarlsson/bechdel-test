// Prints the sitemap's pages whose built HTML differs from the live deploy, one URL a
// line, for the deploy to send to IndexNow. Writes this build's page hashes into the
// site as indexnow-hashes.json, so the next deploy compares against them.
// Usage: node indexnow-changed.mjs <built site dir> > <built site dir>/indexnow-urls.txt
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2];
const MANIFEST = 'indexnow-hashes.json';

const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (urls.length === 0) throw new Error(`no <loc> in ${dist}/sitemap.xml`);

const builtFile = (url) => {
	const path = decodeURIComponent(new URL(url).pathname);
	return join(dist, path.endsWith('/') ? `${path}index.html` : path);
};
const hashes = Object.fromEntries(
	urls.map((url) => [url, createHash('sha256').update(readFileSync(builtFile(url))).digest('hex').slice(0, 16)]),
);
writeFileSync(join(dist, MANIFEST), JSON.stringify(hashes));

const response = await fetch(new URL(`/${MANIFEST}`, urls[0]), { cache: 'no-store' });
// A 404 is the first deploy with IndexNow: every page counts as changed
if (!response.ok && response.status !== 404) {
	throw new Error(`live ${MANIFEST}: HTTP ${response.status}`);
}
const live = response.ok ? await response.json() : {};
for (const url of urls) if (live[url] !== hashes[url]) console.log(url);
