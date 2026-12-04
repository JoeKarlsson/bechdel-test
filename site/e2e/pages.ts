import { readdirSync, readFileSync } from 'node:fs';

// One of each page type, plus the edge cases the film page handles
export const PAGE_TYPES = {
	home: '/',
	'film that passes': '/films/gone-girl-2014/',
	'film that fails': '/films/fight-club-1999/',
	'film with no timeline': '/films/dawn-of-the-dead-1978/',
	'film compared with its subtitles': '/films/pulp-fiction-1994/',
	numbers: '/numbers/',
	'every film': '/films/',
	genres: '/genres/',
	'a genre': '/genres/horror/',
	'a big genre, with its A-to-Z list': '/genres/drama/',
	'a decade': '/decades/1990s/',
	directors: '/directors/',
	'a director': '/directors/greta-gerwig/',
	stars: '/stars/',
	'a star': '/stars/meryl-streep/',
	about: '/about/',
	'case study': '/case-study/',
	privacy: '/privacy/',
	'not found': '/no-such-page/',
	'not found, a film address': '/films/war-dogs-2016/',
};

/** The pages listed in the built sitemap: the core pages and the top films */
export function allPages(): string[] {
	const xml = readFileSync(new URL('../dist/sitemap.xml', import.meta.url), 'utf8');
	return [...xml.matchAll(/<loc>https:\/\/bechdel\.joekarlsson\.com([^<]+)<\/loc>/g)].map((m) => m[1]);
}

type ShelfFilm = { slug: string; title: string; year: number; director: string; score: number };

/** The built shelf, so tests count from the data instead of hard-coding totals that change every batch */
export function shelf(): ShelfFilm[] {
	return JSON.parse(readFileSync(new URL('../dist/shelf.json', import.meta.url), 'utf8'));
}

const FILM_PAGE = /^\/films\/[^/]+\/$/;
const longestWord = (text: string) => Math.max(0, ...text.split(/\s+/).map((word) => word.length));

/**
 * The core pages, a sample of the hub pages, the film pages most likely to break
 * a narrow layout (the longest unbroken words, titles and director names) and
 * an even spread of the rest: about 100 pages however big the shelf grows
 */
export function layoutSample(): string[] {
	const films = shelf();
	const pick = (by: (f: ShelfFilm) => number, count: number) => [...films].sort((a, b) => by(b) - by(a)).slice(0, count);
	const step = Math.max(1, Math.floor(films.length / 40));
	const sampled = [
		...pick((f) => longestWord(f.title), 20),
		...pick((f) => f.title.length, 15),
		...pick((f) => longestWord(f.director) + f.director.length / 100, 15),
		...films.filter((_, i) => i % step === 0),
	].map((f) => `/films/${f.slug}/`);
	return [...new Set([...allPages().filter((path) => !FILM_PAGE.test(path)), ...hubSample(), ...sampled])];
}

/** Every built page under a hub folder, such as /directors/greta-gerwig/ */
function hubPages(hub: string): string[] {
	return readdirSync(new URL(`../dist/${hub}/`, import.meta.url), { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.map((entry) => `/${hub}/${entry.name}/`);
}

/**
 * Hub pages aren't in the sitemap, so they're read from the build: every genre
 * and decade, and for directors and stars the longest names (most likely to
 * overflow) and an even spread of about 20 more
 */
function hubSample(): string[] {
	const spread = (pages: string[]) => {
		const step = Math.max(1, Math.floor(pages.length / 20));
		return [...[...pages].sort((a, b) => b.length - a.length).slice(0, 5), ...pages.filter((_, i) => i % step === 0)];
	};
	return [...hubPages('genres'), ...hubPages('decades'), ...spread(hubPages('directors')), ...spread(hubPages('stars'))];
}
