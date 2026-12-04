// Reading a film out of a /films/<slug>/ address the shelf doesn't have, for the 404 page.
// Only an address shaped like one of ours (title words, then a year) counts as a film:
// anything else could be random, and the page never names a film it only guessed at.
import { closest } from './search.mjs';

const FIRST_FILM_YEAR = 1874; // Passage de Vénus, the oldest surviving film
const SMALL_WORDS = new Set(['a', 'an', 'and', 'the', 'of', 'in', 'to', 'be', 'on', 'at', 'for', 'or', 'by', 'with']);

/**
 * The title and year in a film-shaped slug, or null. Film-shaped means lowercase words
 * joined by hyphens, a plausible four-digit year at the end, and at least one word of
 * three or more letters (so "x-1" or "a-b-2016" don't count).
 */
export function parseFilmSlug(slug, thisYear = new Date().getFullYear()) {
	const match = /^((?:[a-z0-9]+-)+)(\d{4})$/.exec(String(slug ?? ''));
	if (!match) return null;
	const year = Number(match[2]);
	if (year < FIRST_FILM_YEAR || year > thisYear + 1) return null;
	const words = match[1].slice(0, -1).split('-');
	if (!words.some((w) => /[a-z]{3,}/.test(w))) return null;
	const title = words.map((w, i) => (i > 0 && SMALL_WORDS.has(w) ? w : w[0].toUpperCase() + w.slice(1))).join(' ');
	return { base: words.join('-'), title, year };
}

// Words that carry a title: no small words, single letters or years
const STOP = new Set([...SMALL_WORDS, 'is', 'will', 'who', 's', 't']);
const titleWords = (text) =>
	text
		.toLowerCase()
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.split(/[^\p{L}\p{N}]+/u)
		.filter((w) => w.length > 1 && !STOP.has(w) && !/^\d{4}$/.test(w));
const sameWord = (a, b) => a === b || a === `${b}s` || b === `${a}s`;

/**
 * Shelf films close to a parsed slug, best first: the same title in another year, then a
 * near-miss spelling, then titles sharing every word of it or at least two (one shared
 * word alone, like "War" in Star Wars, is noise). The nearest year breaks ties, so star-wars-1977
 * finds A New Hope before a better-known sequel, then popularity (1 = best known).
 */
export function nearestFilms(film, shelf, max = 3) {
	const picks = [];
	const add = (f) => f && !picks.includes(f) && picks.length < max && picks.push(f);
	shelf.filter((f) => f.slug.replace(/-\d{4}$/, '') === film.base).forEach(add);
	add(closest(film.base, shelf, (f) => [f.slug.replace(/-\d{4}$/, '')]));
	const wanted = [...new Set(titleWords(film.base))];
	shelf
		.map((f) => ({ f, hits: wanted.filter((w) => titleWords(f.title).some((t) => sameWord(w, t))).length }))
		.filter((s) => s.hits > 0 && (s.hits === wanted.length || s.hits >= 2))
		.sort((a, b) => b.hits - a.hits || Math.abs(a.f.year - film.year) - Math.abs(b.f.year - film.year) || a.f.popularity - b.f.popularity)
		.forEach((s) => add(s.f));
	return picks;
}
