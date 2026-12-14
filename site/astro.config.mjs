// @ts-check
import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';

export default defineConfig({
	site: 'https://bechdel.joekarlsson.com',
	trailingSlash: 'always',
	// Old film addresses (a title or year fixed, a film removed) forward to
	// their page, so links Google and readers kept don't 404.
	// scripts/check-published-urls.mjs fails the deploy when a live page would vanish.
	redirects: JSON.parse(readFileSync(new URL('./redirects.json', import.meta.url), 'utf8')),
	// Astro's compressor drops the line break between text and a following link
	// or <cite> ("Share it onBluesky") instead of leaving a space; browsers
	// collapse whitespace correctly on their own
	compressHTML: false,
	// A short class per scoped element instead of a data-astro-cid-* attribute:
	// those attributes were a quarter of a film page's bytes, and the 4,000-page
	// build has to stay under GitHub Pages' 1 GB limit. Same specificity (+1).
	scopedStyleStrategy: 'class',
	build: {
		format: 'directory',
		// Every stylesheet is a hashed file, so the CSP can allow styles from 'self'
		// without 'unsafe-inline' for <style> blocks
		inlineStylesheets: 'never',
	},
	// Small scripts would otherwise be inlined into the page, which the CSP
	// (script-src 'self', no 'unsafe-inline') blocks
	vite: { build: { assetsInlineLimit: 0 } },
	// Off for the Playwright run: the toolbar adds its own headings and buttons
	devToolbar: { enabled: process.env.ASTRO_E2E !== '1' },
});
