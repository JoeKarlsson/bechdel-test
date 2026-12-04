import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearestFilms, parseFilmSlug } from '../src/lib/film-slug.mjs';

const shelf = [
	{ slug: 'the-man-who-knew-too-much-1956', title: 'The Man Who Knew Too Much', year: 1956, popularity: 900 },
	{ slug: 'spider-man-into-the-spider-verse-2018', title: 'Spider-Man: Into the Spider-Verse', year: 2018, popularity: 40 },
	{ slug: 'the-dogs-of-war-1980', title: 'The Dogs of War', year: 1980, popularity: 2500 },
	{ slug: 'star-wars-episode-v-the-empire-strikes-back-1980', title: 'Star Wars: Episode V - The Empire Strikes Back', year: 1980, popularity: 10 },
	{ slug: 'star-wars-episode-iv-a-new-hope-1977', title: 'Star Wars: Episode IV - A New Hope', year: 1977, popularity: 30 },
	{ slug: 'reservoir-dogs-1992', title: 'Reservoir Dogs', year: 1992, popularity: 60 },
];

test('a film-shaped slug gives its title and year', () => {
	assert.deepEqual(parseFilmSlug('war-dogs-2016', 2026), { base: 'war-dogs', title: 'War Dogs', year: 2016 });
	assert.deepEqual(parseFilmSlug('the-man-who-knew-too-much-1934', 2026), {
		base: 'the-man-who-knew-too-much',
		title: 'The Man Who Knew Too Much',
		year: 1934,
	});
	assert.equal(parseFilmSlug('tinker-bell-and-the-lost-treasure-2009', 2026).title, 'Tinker Bell and the Lost Treasure');
});

test('anything that might be random is not a film', () => {
	for (const slug of ['asdf123', 'x-1', '2016', 'a-b', 'random-words-no-year', 'a-b-2016', 'war-dogs-16', 'War-Dogs-2016', '', undefined]) {
		assert.equal(parseFilmSlug(slug, 2026), null, slug);
	}
});

test('the year has to be one a film could have', () => {
	assert.equal(parseFilmSlug('war-dogs-1873', 2026), null);
	assert.equal(parseFilmSlug('war-dogs-2028', 2026), null);
	assert.equal(parseFilmSlug('war-dogs-2027', 2026)?.year, 2027);
	assert.equal(parseFilmSlug('passage-de-venus-1874', 2026)?.year, 1874);
});

test('the same title in another year comes first', () => {
	const near = nearestFilms(parseFilmSlug('the-man-who-knew-too-much-1934', 2026), shelf);
	assert.equal(near[0].slug, 'the-man-who-knew-too-much-1956');
	// "Man" alone isn't enough to pull in Spider-Man
	assert.ok(!near.some((f) => f.slug.startsWith('spider-man')));
});

test('titles sharing every word count; one shared word of several does not', () => {
	const near = nearestFilms(parseFilmSlug('war-dogs-2016', 2026), shelf);
	assert.deepEqual(
		near.map((f) => f.slug),
		['the-dogs-of-war-1980'],
	);
});

test('among equal title matches, the nearest year comes first', () => {
	const near = nearestFilms(parseFilmSlug('star-wars-1977', 2026), shelf);
	assert.equal(near[0].slug, 'star-wars-episode-iv-a-new-hope-1977');
});

test('nothing close means an empty list, not a guess', () => {
	assert.deepEqual(nearestFilms(parseFilmSlug('the-needle-1988', 2026), shelf), []);
});
