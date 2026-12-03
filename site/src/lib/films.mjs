// Turns the raw film export (data/films/<id>.json, ~600 KB each, written by
// npm run analyze) into the small shape the pages render. Everything here
// runs at build time; no film JSON ships to the browser.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Resolved from the site folder (where `astro build` and the tests run), not
// from this file: Astro bundles it into a different directory at build time.
const DATA_DIR = resolve(process.cwd(), '../data/films');
// AI reads stay out of the repo (npm run analyze -- --ai writes them here), so
// only a local build has them
const AI_DIR = resolve(process.cwd(), '../data/local/ai');
// Page vs screen comparisons (npm run screen), one per film that has one
const SCREEN_DIR = resolve(process.cwd(), '../data/screen');
// Films ranked by IMDb votes, a stand-in for how often people search for them (npm run search-rank)
const SEARCH_RANK_FILE = resolve(process.cwd(), '../data/search-rank.json');

// The sitemap lists the core pages plus this many films, most searched first.
// Google rations crawl on a new site: grow this by 300 to 500 once Search
// Console shows most of the listed films indexed (scripts/analytics/gsc.py index).
export const SITEMAP_FILMS = 300;

// Under this many films in its five years, a year chart's pooled line is dashed:
// a pool this small swings by 10 points or more
export const THIN_POOL = 50;

/**
 * Whole-number shares of 100 that add up to exactly 100: each count's share
 * rounded down, then the leftover points go to the largest remainders
 * @param {number[]} counts
 * @returns {number[]}
 */
export function outOf100(counts) {
	const total = counts.reduce((a, b) => a + b, 0);
	const exact = counts.map((c) => (c / total) * 100);
	const shares = exact.map(Math.floor);
	const missing = 100 - shares.reduce((a, b) => a + b, 0);
	const byRemainder = exact.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]);
	for (let k = 0; k < missing; k++) shares[byRemainder[k][1]]++;
	return shares;
}

// The page vs screen method and how its flags were checked
export const METHODS_URL = 'https://github.com/JoeKarlsson/bechdel-test/blob/main/docs/page-vs-screen/METHODS.md';

// Every model that has written a film's AI analysis, keyed by the id the
// analyzer stores as enhancedAnalytics.aiModel (src/aiAnalyzer.js). Analyses
// from before 2026-11-06 store none: Claude 3.5 Haiku wrote all of those.
export const AI_MODELS = {
	'claude-3-5-haiku-20241022': { name: 'Claude 3.5 Haiku', maker: 'Anthropic' },
	'openrouter/deepseek/deepseek-v4.1-flash': { name: 'DeepSeek V4.1 Flash', maker: 'DeepSeek' },
};
const MODEL_BEFORE_IDS_WERE_STORED = 'claude-3-5-haiku-20241022';

/** The model that wrote an analysis; an id missing from AI_MODELS fails the build */
export function aiModelOf(aiModelId) {
	const id = text(aiModelId) ?? MODEL_BEFORE_IDS_WERE_STORED;
	const model = AI_MODELS[id];
	if (!model) throw new Error(`Unknown AI model "${id}": add it to AI_MODELS in site/src/lib/films.mjs`);
	return { id, ...model };
}

// How many bars the scene-by-scene timeline gets, whatever the film's length
export const TIMELINE_BARS = 48;

/** "Evil Dead II: Dead by Dawn (1987)" -> "Evil Dead II: Dead by Dawn" */
export function cleanTitle(title) {
	return String(title ?? '').replace(/\s*\(\d{4}\)\s*$/, '').trim();
}

/** URL slug from title and year: "Freddy vs. Jason", 2003 -> "freddy-vs-jason-2003" */
export function slugify(title, year) {
	const base = cleanTitle(title)
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/&/g, ' and ')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return year ? `${base}-${year}` : base;
}

/** The three rules are cumulative: a score of 2 means rules 1 and 2 pass, rule 3 fails. */
export function rulesFromScore(score) {
	const s = Number.isFinite(score) ? score : 0;
	return [s >= 1, s >= 2, s >= 3];
}

/** A number from fields like "8.1", 79, "N/A" or null; null when there isn't one */
export function toNumber(value) {
	const n = typeof value === 'number' ? value : Number.parseFloat(value);
	return Number.isFinite(n) ? n : null;
}

/** Lines per speaker, most first, from the parsed script `npm run analyze` stores */
export function speakersFrom(script) {
	return script.speakers.map((s) => ({ name: titleCase(s.name), lines: s.lines, gender: s.gender, actor: s.actor ?? null }));
}

// A lead is one of this many characters with the most lines
export const LEADS = 2;

/**
 * The film's first and last line and who says them, from `npm run analyze`;
 * either is null when the script has no clear one. rank 1 has the most lines.
 */
export function bookendsFrom(script, speakers) {
	if (!script.bookends) return null;
	const said = (end) => end && {
		text: end.text,
		line: end.line,
		name: speakers[end.speaker].name,
		gender: speakers[end.speaker].gender ?? null,
		lines: speakers[end.speaker].lines,
		rank: end.speaker + 1,
		lead: end.speaker < LEADS,
	};
	const first = said(script.bookends.first);
	const last = said(script.bookends.last);
	return first || last ? { first, last } : null;
}

/**
 * Women's and men's lines across the film, in `bars` even groups of scenes,
 * with where each group takes place and who speaks most in it
 */
export function timelineFrom(script, bars = TIMELINE_BARS) {
	const { scenes, speakers } = script;
	// A script with no scene headings parses as one scene: nothing to plot
	if (scenes.length < 2) return [];
	const per = Math.max(1, Math.ceil(scenes.length / bars));
	const out = [];
	for (let i = 0; i < scenes.length; i += per) {
		const group = scenes.slice(i, i + per);
		let w = 0;
		let m = 0;
		const voices = new Map();
		const places = [];
		for (const scene of group) {
			if (scene.place && !places.includes(scene.place)) places.push(scene.place);
			for (const [index, lines] of Object.entries(scene.lines)) {
				const speaker = speakers[index];
				if (speaker.gender === 'w') w += lines;
				else if (speaker.gender === 'm') m += lines;
				const name = titleCase(speaker.name);
				voices.set(name, { name, gender: speaker.gender, lines: (voices.get(name)?.lines ?? 0) + lines });
			}
		}
		const top = [...voices.values()].sort((a, b) => b.lines - a.lines).slice(0, 4);
		out.push({ from: i + 1, to: i + group.length, w, m, places: places.slice(0, 3), speakers: top });
	}
	return out;
}

// Key crew jobs as the film page names them, in order; jobs with the same
// label (Screenplay, Writer) are listed together
const CREW_LABELS = {
	Director: 'Directed by',
	Screenplay: 'Written by',
	Writer: 'Written by',
	Story: 'Story by',
	Novel: 'From the novel by',
	Producer: 'Produced by',
	'Director of Photography': 'Shot by',
	Editor: 'Edited by',
	'Original Music Composer': 'Music by',
	'Production Design': 'Production design by',
	'Costume Design': 'Costumes by',
	Casting: 'Cast by',
};

/**
 * Key crew grouped by what they did, and each department's head count by
 * gender, biggest first. Gender is "w", "m", "nb" (non-binary) or null.
 */
export function crewFrom(crew) {
	if (!crew) return null;
	const roles = [];
	for (const r of crew.roles) {
		const label = CREW_LABELS[r.job] ?? r.job;
		let group = roles.find((g) => g.label === label);
		if (!group) roles.push((group = { label, people: [] }));
		if (!group.people.some((p) => p.name === r.name)) group.people.push({ name: r.name, gender: r.gender });
	}
	const departments = Object.entries(crew.departments)
		.map(([name, c]) => ({ name, ...c, total: c.w + c.m + c.nb + c.unknown }))
		.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
	const all = departments.reduce((acc, d) => ({ w: acc.w + d.w, m: acc.m + d.m, nb: acc.nb + d.nb, unknown: acc.unknown + d.unknown }), { w: 0, m: 0, nb: 0, unknown: 0 });
	const people = roles.flatMap((g) => g.people);
	return { roles, departments, all, keyWomen: people.filter((p) => p.gender === 'w').length, keyPeople: people.length };
}

/**
 * Films most like this one: shared genres count most, then the same director,
 * then how close the years are. Verdict doesn't matter; each tape shows its own.
 */
export function relatedFilms(film, films, n = 6) {
	const score = (other) => {
		const genres = other.genres.filter((g) => film.genres.includes(g)).length;
		const director = other.directors.some((d) => film.directors.includes(d)) ? 1 : 0;
		const years = film.year && other.year ? Math.abs(film.year - other.year) : 50;
		return genres * 10 + director * 15 + Math.max(0, 10 - years / 2);
	};
	return films
		.filter((f) => f.id !== film.id)
		.map((f) => ({ f, s: score(f) }))
		.sort((a, b) => b.s - a.s || a.f.popularity - b.f.popularity)
		.slice(0, n)
		.map(({ f }) => f);
}

/**
 * Every film's related films (id -> films), with no film left out: when the
 * closest matches never point at a film, it takes the last slot of the film
 * most like it whose last pick is linked from elsewhere too. Similarity is
 * symmetric, so the film's own nearest neighbours are the best hosts.
 */
const relatedCache = new WeakMap();
export function relatedLists(films, n = 6) {
	if (relatedCache.has(films)) return relatedCache.get(films);
	const byId = new Map(films.map((f) => [f.id, f]));
	const lists = new Map(films.map((f) => [f.id, relatedFilms(f, films, n)]));
	const inbound = new Map(films.map((f) => [f.id, 0]));
	for (const list of lists.values()) for (const f of list) inbound.set(f.id, inbound.get(f.id) + 1);
	const hosted = new Set();
	for (const orphan of films.filter((f) => inbound.get(f.id) === 0)) {
		for (const host of relatedFilms(orphan, films, films.length)) {
			const list = lists.get(host.id);
			const last = list.at(-1);
			if (hosted.has(host.id) || !last || inbound.get(last.id) < 2) continue;
			list[list.length - 1] = byId.get(orphan.id);
			inbound.set(last.id, inbound.get(last.id) - 1);
			inbound.set(orphan.id, 1);
			hosted.add(host.id);
			break;
		}
	}
	relatedCache.set(films, lists);
	return lists;
}

// Hub pages: one per genre, decade and director with enough films to say something
export const HUB_MIN_FILMS = { genre: 5, decade: 5, director: 3, star: 3 };
// A film's stars: its top-billed actors
export const STAR_BILLING = 3;
// Genre names as a sentence uses them: "horror films", "animated films"
const GENRE_ADJECTIVES = {
	Animation: 'animated',
	Biography: 'biographical',
	'Film-Noir': 'film noir',
	History: 'historical',
	'Sci-Fi': 'science fiction',
	Sport: 'sports',
};
export const genreAdjective = (genre) => GENRE_ADJECTIVES[genre] ?? genre.toLowerCase();
export const decadeOfYear = (year) => Math.floor(year / 10) * 10;
export const hubHref = {
	genre: (genre) => `/genres/${slugify(genre)}/`,
	decade: (decade) => `/decades/${decade}s/`,
	director: (name) => `/directors/${slugify(name)}/`,
	star: (name) => `/stars/${slugify(name)}/`,
};

/**
 * Genre, decade and director hubs: { genres, decades, directors }, each a list
 * of { key, slug, href, films, pass, womenLines } with films most popular
 * first. Groups under HUB_MIN_FILMS get no hub. Slugs must not collide.
 */
const hubCache = new WeakMap();
export function hubs(films) {
	if (hubCache.has(films)) return hubCache.get(films);
	const group = (kind, keysOf) => {
		const byKey = new Map();
		for (const f of films) for (const key of new Set(keysOf(f))) byKey.set(key, [...(byKey.get(key) ?? []), f]);
		const list = [...byKey]
			.filter(([, fs]) => fs.length >= HUB_MIN_FILMS[kind])
			.map(([key, fs]) => {
				const href = hubHref[kind](key);
				return {
					key,
					slug: href.split('/').at(-2),
					href,
					films: [...fs].sort((a, b) => a.popularity - b.popularity),
					pass: fs.filter((f) => f.bechdel.pass).length,
					womenLines: median(fs.map(womenLineShare).filter((x) => x !== null)),
				};
			});
		const slugs = new Set();
		for (const h of list) {
			if (!h.slug || slugs.has(h.slug)) throw new Error(`Two ${kind} hubs share the slug "${h.slug}" (${h.key})`);
			slugs.add(h.slug);
		}
		return list;
	};
	const result = {
		genres: group('genre', (f) => f.genres).sort((a, b) => b.films.length - a.films.length),
		decades: group('decade', (f) => (f.year ? [decadeOfYear(f.year)] : [])).sort((a, b) => a.key - b.key),
		directors: group('director', (f) => f.directors).sort((a, b) => a.key.localeCompare(b.key)),
		stars: group('star', (f) => (f.cast ?? []).slice(0, STAR_BILLING).map((c) => c.actor)).sort((a, b) => a.key.localeCompare(b.key)),
	};
	hubCache.set(films, result);
	return result;
}

function titleCase(name) {
	return name.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

const list = (x) => (Array.isArray(x) ? x.filter(Boolean) : []);
const text = (x) => (typeof x === 'string' && x.trim() ? x.trim() : null);

/** The AI's read of the script, with every section the analysis stores */
function aiFrom(ea) {
	// Only an AI run stamps analysisTimestamp; films analyzed without --ai have none
	if (!text(ea?.analysisTimestamp)) return null;
	const v = ea.enhancedBechdelValidation;
	return {
		review: v
			? {
					scenes: list(v.scenes).map((s) => ({
						result: s.llmResult,
						confidence: toNumber(s.confidence),
						reasoning: text(s.reasoning),
						subject: text(s.conversationSubject),
						women: list(s.femaleCharactersIdentified),
					})),
					score: toNumber(v.overallAssessment?.llmRecommendedScore),
					pass: v.overallAssessment?.llmPass === true,
					reasoning: text(v.overallAssessment?.reasoning),
				}
			: null,
		scores: {
			agency: toNumber(ea.femaleAgency?.agencyScore),
			stereotyping: toNumber(ea.stereotypes?.stereotypeScore),
			bias: toNumber(ea.biasDetection?.biasScore),
			diversity: toNumber(ea.intersectionality?.diversityScore),
			power: toNumber(ea.powerDynamics?.powerDynamicsScore),
		},
		agency: {
			drives: list(ea.femaleAgency?.plotDrivingMoments),
			reacts: list(ea.femaleAgency?.reactiveMoments),
			decisions: text(ea.femaleAgency?.decisionMaking),
			goals: text(ea.femaleAgency?.goalPursuit),
		},
		power: {
			interruptions: list(ea.powerDynamics?.interruptionPatterns),
			questions: text(ea.powerDynamics?.questionCommandAnalysis),
			speakingTime: text(ea.powerDynamics?.speakingTimeAnalysis),
			authority: list(ea.powerDynamics?.authorityPatterns),
		},
		compare: [
			['Talk about', list(ea.topics?.femaleTopics).join(', '), list(ea.topics?.maleTopics).join(', ')],
			['Range of topics', text(ea.topics?.topicDiversity?.female), text(ea.topics?.topicDiversity?.male)],
			['Expertise', text(ea.topics?.expertise?.female), text(ea.topics?.expertise?.male)],
			['Feel', text(ea.sentiment?.emotionalRange?.female), text(ea.sentiment?.emotionalRange?.male)],
			['Emotional patterns', text(ea.sentiment?.femaleEmotionalPatterns), text(ea.sentiment?.maleEmotionalPatterns)],
			['Sound', text(ea.vocabulary?.femaleVocabulary), text(ea.vocabulary?.maleVocabulary)],
			['Special vocabulary', text(ea.vocabulary?.technicalLanguage?.female), text(ea.vocabulary?.technicalLanguage?.male)],
			['Arc', text(ea.characterDevelopment?.femaleCharacterDevelopment), text(ea.characterDevelopment?.maleCharacterDevelopment)],
			['Depth', text(ea.characterDevelopment?.complexityDepth?.female), text(ea.characterDevelopment?.complexityDepth?.male)],
		].filter(([, w, m]) => w || m),
		compareNotes: [text(ea.sentiment?.comparison), text(ea.characterDevelopment?.developmentComparison), text(ea.characterDevelopment?.growthPatterns)].filter(Boolean),
		archetypes: Object.entries(ea.stereotypes?.characterArchetypes ?? {}).map(([name, kind]) => ({ name, kind })),
		flags: {
			stereotypes: { found: list(ea.stereotypes?.detectedStereotypes), patterns: list(ea.stereotypes?.problematicPatterns) },
			bias: {
				found: list(ea.biasDetection?.detectedBiases),
				patterns: list(ea.biasDetection?.biasPatterns),
				microaggressions: list(ea.biasDetection?.microaggressions),
				systemic: text(ea.biasDetection?.systemicBias),
			},
			diversity: {
				gaps: list(ea.intersectionality?.representationGaps),
				identity: text(ea.intersectionality?.identityAnalysis),
				tokenism: text(ea.intersectionality?.tokenismDetected),
			},
		},
		recommendations: [
			['Agency', ea.femaleAgency?.recommendations],
			['Stereotypes', ea.stereotypes?.recommendations],
			['Bias', ea.biasDetection?.recommendations],
			['Diversity', ea.intersectionality?.recommendations],
			['Power', ea.powerDynamics?.recommendations],
			['Emotion', ea.sentiment?.recommendations],
			['Topics', ea.topics?.recommendations],
			['Vocabulary', ea.vocabulary?.recommendations],
			['Character', ea.characterDevelopment?.recommendations],
		]
			.map(([area, t]) => ({ area, text: text(t) }))
			.filter((r) => r.text),
		analyzedAt: text(ea.analysisTimestamp),
		model: aiModelOf(ea.aiModel),
	};
}

const share = (n, d) => (d > 0 ? n / d : null);
// Women's and men's cut rates are compared only when both say this many lines in the script
export const CUT_RATE_MIN_LINES = 20;
// Conversations between women and women's other lines are compared only when each has this many lines
export const CONVERSATION_MIN_LINES = 10;
// Lengths of a film's passing conversations, in all, in seconds: [from, to)
export const PASSING_BINS = [[0, 10], [10, 30], [30, 60], [60, 120], [120, 300], [300, Infinity]];

/**
 * A film's page vs screen comparison (data/screen/<id>.json): how much of
 * the script reaches the screen, what's said that isn't in it, and the
 * Bechdel test on what's said. null when the film wasn't compared.
 */
export function screenFrom(s) {
	if (!s) return null;
	if (s.excluded) return { excluded: s.excluded, draft: s.script.draft };
	const cutShare = (g) => share(s.byGender[g].cut, s.byGender[g].lines);
	const { page, strict, lenient, change } = s.bechdel;
	return {
		excluded: null,
		draft: s.script.draft,
		survival: share(s.words.kept, s.words.page),
		notInScript: share(s.words.notInScript, s.words.screen),
		words: s.words,
		lines: s.lines,
		cut: { w: cutShare('w'), m: cutShare('m'), wLines: s.byGender.w.lines, mLines: s.byGender.m.lines },
		byScriptOrder: s.byScriptOrder.map((b) => ({ kept: b.kept ?? 0, changed: b.changed ?? 0, cut: b.cut ?? 0 })),
		byMinute: s.byMinute,
		runtimeMinutes: Math.round(s.runtimeSeconds / 60),
		runtimeSeconds: s.runtimeSeconds,
		// both readings of lines nobody in the script says agree on pass or fail, unless change is 'unclear'
		bechdel: { page: page.score, low: Math.min(strict.score, lenient.score), high: Math.max(strict.score, lenient.score), change },
		quotes: s.quotes,
		// the conversations that pass on screen, in seconds (null when the film doesn't pass on screen)
		passing: s.passingConversations ?? null,
		// share of named women's lines cut, in conversations between women and elsewhere
		conversationCut: s.conversations
			? Object.fromEntries(['w', 'm'].map((g) => {
				const c = s.conversations[g];
				return [g, { conversation: share(c.conversation.cut, c.conversation.lines), other: share(c.other.cut, c.other.lines), conversationLines: c.conversation.lines, otherLines: c.other.lines }];
			}))
			: null,
		subtitles: { versions: s.subtitles.used, sdh: s.subtitles.sdh, agreement: s.subtitles.meanAgreement },
	};
}

/** The film passes on the page and fails on screen, or the other way round */
export const changesOnScreen = (film) => ['page-pass-screen-fail', 'page-fail-screen-pass'].includes(film.screen?.bechdel?.change);

/** One raw export record -> what the site needs */
export function normalizeFilm(raw) {
	const b = raw.bechdelResults ?? {};
	const score = toNumber(b.bechdelScore) ?? 0;
	const year = toNumber(raw.year);
	const actors = list(raw.actors);
	const ea = raw.enhancedAnalytics;
	if (!raw.script) throw new Error(`${raw.title} has no parsed script: run npm run analyze -- --force on it`);
	const speakers = speakersFrom(raw.script);
	// Lines by gender; "unknown" are speakers the analysis couldn't place
	// (crowds, minor parts). Pages show that share instead of hiding it.
	const knownLines = speakers.reduce(
		(acc, s) => {
			acc[s.gender ?? 'unknown'] += s.lines;
			return acc;
		},
		{ w: 0, m: 0, unknown: 0 },
	);
	const castWithGender = actors.filter((a) => a.actorActress === '1' || a.actorActress === '2');
	const readers = raw.bechdelData && toNumber(raw.bechdelData.rating) !== null
		? { score: toNumber(raw.bechdelData.rating), dubious: raw.bechdelData.dubious === 1, id: raw.bechdelData.id ?? null }
		: null;
	const scenesPass = toNumber(b.numScenesPass) ?? 0;
	return {
		id: String(raw._id),
		imdbId: text(raw.idIMDB),
		images: { poster: text(raw.images?.poster), backdrop: text(raw.images?.backdrop) },
		slug: slugify(raw.title, year),
		title: cleanTitle(raw.title),
		year,
		released: text(raw.releaseDate),
		added: text(raw.dateUploaded),
		genres: list(raw.genres),
		rated: text(raw.rated) && raw.rated !== 'N/A' ? raw.rated : null,
		imdbRating: toNumber(raw.rating),
		metascore: toNumber(raw.metascore),
		imdbUrl: text(raw.urlIMDB),
		plot: text(raw.plot) ?? text(raw.simplePlot),
		awards: list(raw.awards).map((a) => a.name).filter(Boolean),
		directors: list(raw.directors).map((d) => d.name).filter((n) => n && n !== 'N/A'),
		writers: list(raw.writers).map((w) => w.name).filter((n) => n && n !== 'N/A'),
		bechdel: {
			score,
			pass: score === 3,
			rules: rulesFromScore(score),
			scenesPass,
			scenesTotal: scenesPass + (toNumber(b.numScenesDontPass) ?? 0),
			womenChars: toNumber(b.numOfFemalesChars),
			menChars: toNumber(b.numOfMaleChars),
			womenSpeaking: toNumber(b.numOfFemalesCharsWithDialogue),
			menSpeaking: toNumber(b.numOfMaleCharsWithDialogue),
			// Some exports list the same excerpt more than once
			passingScenes: [...new Set(list(b.scenesThatPass).map((x) => String(x).trim()))],
		},
		readers,
		cast: actors
			.filter((a) => a.actorName)
			.map((a) => ({ actor: a.actorName, role: a.character || null, gender: a.actorActress === '1' ? 'w' : a.actorActress === '2' ? 'm' : null })),
		castCounts: castWithGender.length
			? { w: castWithGender.filter((a) => a.actorActress === '1').length, m: castWithGender.filter((a) => a.actorActress === '2').length }
			: null,
		speakers,
		lines: knownLines,
		timeline: timelineFrom(raw.script),
		sceneCount: raw.script.scenes.length,
		dialogueCount: raw.script.dialogueLines,
		measures: raw.script.measures ?? null,
		bookends: bookendsFrom(raw.script, speakers),
		earlyDraft: raw.script.earlyDraft ?? null,
		crew: crewFrom(raw.crew),
		money: raw.money && (raw.money.budget || raw.money.revenue) ? { budget: raw.money.budget, revenue: raw.money.revenue } : null,
		// Top-billed actors with a known age at release, women and men
		ages: actors
			.filter((a) => Number.isFinite(a.age) && (a.actorActress === '1' || a.actorActress === '2'))
			.map((a) => ({ actor: a.actorName, role: a.character || null, age: a.age, gender: a.actorActress === '1' ? 'w' : 'm' })),
		ai: aiFrom(ea),
		screen: screenFrom(raw.screen),
	};
}

const median = (xs) => {
	if (!xs.length) return null;
	const s = [...xs].sort((a, b) => a - b);
	const mid = Math.floor(s.length / 2);
	return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
const average = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const rate = (films) => ({ films: films.length, pass: films.filter((f) => f.bechdel.pass).length });
const womenLineShare = (f) => (f.lines && f.lines.w + f.lines.m > 0 ? f.lines.w / (f.lines.w + f.lines.m) : null);
const hasWomanIn = (f, label) => !!f.crew?.roles.find((g) => g.label === label)?.people.some((p) => p.gender === 'w');

// Crew jobs compared across the shelf, as crewFrom labels them
export const SHELF_JOBS = ['Directed by', 'Written by', 'Produced by', 'Shot by', 'Edited by', 'Music by', 'Production design by', 'Costumes by', 'Cast by'];

/**
 * The whole shelf in numbers: pass rates by year and genre, how far films get,
 * who gets heard, who made the films, the cast's ages and the money. Genres
 * with fewer than `minGroup` films are left out. Every year from the earliest
 * film to the latest is listed; its own share is null under `minYear` films,
 * and so is the figure for the five years around it (all films pooled) when
 * those five years hold fewer than `minYear` films.
 */
export function shelfStats(films, { minGroup = 5, minYear = 10 } = {}) {
	const genres = new Map();
	for (const f of films) for (const g of f.genres) genres.set(g, [...(genres.get(g) ?? []), f]);
	const byGenre = [...genres]
		.filter(([, fs]) => fs.length >= minGroup)
		.map(([label, fs]) => ({ label, ...rate(fs) }))
		.sort((a, b) => b.pass / b.films - a.pass / a.films || b.films - a.films);

	const rated = films.filter((f) => f.readers);
	const withMeasures = films.filter((f) => f.measures && f.dialogueCount > 0);
	const firstShares = withMeasures.filter((f) => f.measures.firstWomanLine !== null).map((f) => (f.measures.firstWomanLine - 1) / f.dialogueCount);

	const jobs = SHELF_JOBS.map((label) => {
		const people = films.flatMap((f) => f.crew?.roles.find((g) => g.label === label)?.people ?? []);
		const count = (g) => people.filter((p) => p.gender === g).length;
		return { label, w: count('w'), m: count('m'), nb: count('nb'), unknown: count(null), films: films.filter((f) => f.crew?.roles.some((g) => g.label === label)).length };
	}).filter((j) => j.w + j.m + j.nb > 0);
	const split = (test, among = films) => ({ yes: rate(among.filter(test)), no: rate(among.filter((f) => !test(f))) });

	// Last words: who has each film's first and last line
	const withEnds = films.filter((f) => f.bookends);
	const whoSays = (end) => {
		const said = withEnds.map((f) => f.bookends[end]).filter(Boolean);
		const count = (gender, lead) => said.filter((l) => l.gender === gender && l.lead === lead).length;
		return {
			films: said.length,
			none: films.length - said.length,
			wLead: count('w', true),
			wSide: count('w', false),
			mLead: count('m', true),
			mSide: count('m', false),
			unknown: said.filter((l) => l.gender === null).length,
		};
	};
	const womenSay = (fs, end) => ({ films: fs.filter((f) => f.bookends?.[end]).length, w: fs.filter((f) => f.bookends?.[end]?.gender === 'w').length });
	const ledBy = (gender) => {
		const fs = withEnds.filter((f) => f.speakers[0]?.gender === gender);
		return { ...womenSay(fs, 'last'), topCloses: fs.filter((f) => f.bookends.last?.rank === 1).length };
	};
	// Few films before 1980 are on the shelf, so they share one row
	const decadeOf = (year) => (year < 1980 ? 1970 : Math.floor(year / 10) * 10);
	const decades = [...new Set(withEnds.filter((f) => f.year).map((f) => decadeOf(f.year)))].sort();
	const bothBy = (gender) => withEnds.filter((f) => f.bookends.first?.gender === gender && f.bookends.last?.gender === gender).length;
	const pooledLines = films.reduce((acc, f) => ({ w: acc.w + f.lines.w, m: acc.m + f.lines.m }), { w: 0, m: 0 });

	const withAges = films.filter((f) => f.ages.some((a) => a.gender === 'w') && f.ages.some((a) => a.gender === 'm'));
	const meanAge = (f, g) => average(f.ages.filter((a) => a.gender === g).map((a) => a.age));
	const multiple = (f) => (f.money?.budget && f.money?.revenue ? f.money.revenue / f.money.budget : null);
	const multiples = (fs) => fs.map(multiple).filter((x) => x !== null);

	const years = new Map();
	for (const f of films) if (f.year) years.set(f.year, [...(years.get(f.year) ?? []), f]);
	const around = (y) => films.filter((f) => f.year && Math.abs(f.year - y) <= 2);
	const share = (r) => r.pass / r.films;
	const yearSpan = years.size ? [Math.min(...years.keys()), Math.max(...years.keys())] : [0, -1];
	const byYear = Array.from({ length: yearSpan[1] - yearSpan[0] + 1 }, (_, i) => {
		const year = yearSpan[0] + i;
		const fs = years.get(year) ?? [];
		const pooled = around(year);
		const enough = fs.length >= minYear;
		const pooledEnough = pooled.length >= minYear;
		return {
			year,
			...rate(fs),
			shown: enough,
			fiveYearFilms: pooled.length,
			fiveYearPass: pooledEnough ? share(rate(pooled)) : null,
			womenLines: enough ? median(fs.map(womenLineShare).filter((x) => x !== null)) : null,
			fiveYearWomenLines: pooledEnough ? median(pooled.map(womenLineShare).filter((x) => x !== null)) : null,
		};
	});

	// Page vs screen: films compared with their subtitles (data/screen)
	const compared = films.filter((f) => f.screen && !f.screen.excluded);
	const DRAFTS = ['shooting', 'early', 'unknown'];
	const bothCut = compared.filter((f) => f.screen.cut.wLines >= CUT_RATE_MIN_LINES && f.screen.cut.mLines >= CUT_RATE_MIN_LINES);
	const changed = (kind) => compared.filter((f) => f.screen.bechdel.change === kind);
	const pageVsScreen = {
		films: compared.length,
		// why films were left out, most common first: { reason, films }
		excluded: Object.entries(Object.groupBy(films.filter((f) => f.screen?.excluded), (f) => f.screen.excluded))
			.map(([reason, fs]) => ({ reason, films: fs.length }))
			.sort((a, b) => b.films - a.films),
		survival: median(compared.map((f) => f.screen.survival)),
		notInScript: median(compared.map((f) => f.screen.notInScript)),
		byDraft: DRAFTS.map((draft) => {
			const fs = compared.filter((f) => f.screen.draft === draft);
			return { draft, films: fs.length, survival: median(fs.map((f) => f.screen.survival)) };
		}).filter((d) => d.films >= minGroup),
		cut: {
			films: bothCut.length,
			w: median(bothCut.map((f) => f.screen.cut.w)),
			m: median(bothCut.map((f) => f.screen.cut.m)),
			womenMore: bothCut.filter((f) => f.screen.cut.w > f.screen.cut.m).length,
			menMore: bothCut.filter((f) => f.screen.cut.m > f.screen.cut.w).length,
		},
		passing: (() => {
			const seconds = compared.map((f) => f.screen.passing?.seconds).filter((x) => x !== undefined);
			return { films: seconds.length, seconds: median(seconds), under30: seconds.length ? seconds.filter((x) => x < 30).length / seconds.length : null };
		})(),
		// median share of lines cut, in conversations between two women (or two men) and in their other lines
		conversations: Object.fromEntries(['w', 'm'].map((g) => {
			const fs = compared.filter((f) => f.screen.conversationCut?.[g].conversationLines >= CONVERSATION_MIN_LINES && f.screen.conversationCut[g].otherLines >= CONVERSATION_MIN_LINES);
			return [g, { films: fs.length, conversation: median(fs.map((f) => f.screen.conversationCut[g].conversation)), other: median(fs.map((f) => f.screen.conversationCut[g].other)) }];
		})),
		// what each page verdict becomes on screen
		flows: Object.fromEntries([['pass', true], ['fail', false]].map(([key, pass]) => {
			const fs = compared.filter((f) => f.bechdel.pass === pass);
			return [key, { films: fs.length, same: fs.filter((f) => f.screen.bechdel.change === 'same').length, flips: fs.filter((f) => changesOnScreen(f)).length, unclear: fs.filter((f) => f.screen.bechdel.change === 'unclear').length }];
		})),
		// films by share of the script heard, in tenths
		survivalBins: Array.from({ length: 10 }, (_, k) => compared.filter((f) => Math.min(9, Math.floor(f.screen.survival * 10)) === k).length),
		// films that pass on screen, by how long their passing conversations last in all
		passingBins: PASSING_BINS.map(([from, to]) => compared.filter((f) => f.screen.passing && f.screen.passing.seconds >= from && f.screen.passing.seconds < to).length),
		unclear: changed('unclear').length,
		// best known first, as loadFilms sorts them
		passToFail: changed('page-pass-screen-fail'),
		failToPass: changed('page-fail-screen-pass'),
	};

	return {
		...rate(films),
		pageVsScreen,
		// where readers rated a film: how often each side says pass, and which way they disagree
		readers: {
			films: rated.length,
			agree: rated.filter((f) => f.bechdel.pass === (f.readers.score === 3)).length,
			parserPass: rated.filter((f) => f.bechdel.pass).length,
			readersPass: rated.filter((f) => f.readers.score === 3).length,
			onlyParserPasses: rated.filter((f) => f.bechdel.pass && f.readers.score !== 3).length,
			onlyReadersPass: rated.filter((f) => !f.bechdel.pass && f.readers.score === 3).length,
		},
		byYear,
		byGenre,
		scores: [0, 1, 2, 3].map((score) => ({ score, films: films.filter((f) => f.bechdel.score === score).length })),
		heard: {
			films: withMeasures.length,
			firstWomanShare: median(firstShares),
			noWomanSpeaks: withMeasures.filter((f) => f.measures.firstWomanLine === null).length,
			womenWordShare: median(withMeasures.map((f) => (f.measures.words.w + f.measures.words.m > 0 ? f.measures.words.w / (f.measures.words.w + f.measures.words.m) : null)).filter((x) => x !== null)),
			womenConversations: withMeasures.reduce((n, f) => n + f.measures.womenConversations, 0),
			menConversations: withMeasures.reduce((n, f) => n + f.measures.menConversations, 0),
			reversePass: withMeasures.filter((f) => f.measures.reverseScore === 3).length,
		},
		lastWords: {
			films: withEnds.length,
			first: whoSays('first'),
			last: whoSays('last'),
			womenLineShare: pooledLines.w / (pooledLines.w + pooledLines.m),
			ledByWoman: ledBy('w'),
			ledByMan: ledBy('m'),
			pass: womenSay(withEnds.filter((f) => f.bechdel.pass), 'last'),
			fail: womenSay(withEnds.filter((f) => !f.bechdel.pass), 'last'),
			byDecade: decades.map((decade) => {
				const fs = withEnds.filter((f) => f.year && decadeOf(f.year) === decade);
				return { decade, first: womenSay(fs, 'first'), last: womenSay(fs, 'last') };
			}),
			bothWomen: bothBy('w'),
			bothMen: bothBy('m'),
		},
		jobs,
		womanDirector: split((f) => hasWomanIn(f, 'Directed by')),
		// films directed by women lean toward drama, so the same split within it
		womanDirectorDrama: split((f) => hasWomanIn(f, 'Directed by'), films.filter((f) => f.genres.includes('Drama'))),
		womanWriter: split((f) => hasWomanIn(f, 'Written by')),
		womanStar: split((f) => (f.cast ?? []).slice(0, STAR_BILLING).some((c) => c.gender === 'w')),
		ages: {
			films: withAges.length,
			women: average(withAges.map((f) => meanAge(f, 'w'))),
			men: average(withAges.map((f) => meanAge(f, 'm'))),
			womenYounger: withAges.filter((f) => meanAge(f, 'w') < meanAge(f, 'm')).length,
		},
		money: {
			pass: { films: multiples(films.filter((f) => f.bechdel.pass)).length, multiple: median(multiples(films.filter((f) => f.bechdel.pass))) },
			fail: { films: multiples(films.filter((f) => !f.bechdel.pass)).length, multiple: median(multiples(films.filter((f) => !f.bechdel.pass))) },
		},
	};
}

/**
 * People with at least `minFilms` films on the shelf, best pass rate first
 * (ties: more films first, then by name). `namesOf` picks a film's people,
 * say its directors. Each person's films are listed passing first, then by year.
 */
export function peopleRanking(films, namesOf, minFilms) {
	const byName = new Map();
	for (const f of films) for (const name of new Set(namesOf(f))) byName.set(name, [...(byName.get(name) ?? []), f]);
	return [...byName]
		.filter(([, fs]) => fs.length >= minFilms)
		.map(([name, fs]) => ({
			name,
			...rate(fs),
			films: fs
				.map((f) => ({ slug: f.slug, title: f.title, year: f.year, pass: f.bechdel.pass }))
				.sort((a, b) => b.pass - a.pass || (a.year ?? 0) - (b.year ?? 0)),
		}))
		.sort((a, b) => b.pass / b.films.length - a.pass / a.films.length || b.films.length - a.films.length || a.name.localeCompare(b.name));
}

/**
 * The first `count` of a ranking, plus anyone tied with the last of them, so
 * a cut never splits people with the same pass rate. Reverse the ranking
 * first for the bottom end.
 */
export function rankingEnd(ranking, count) {
	const rateOf = (p) => p.pass / p.films.length;
	const cut = ranking[count - 1];
	if (!cut) return ranking;
	return ranking.filter((p, i) => i < count || rateOf(p) === rateOf(cut));
}

/**
 * Every film, most popular first (IMDb rating, then Metascore; films with
 * neither go last). Reads the export once per build.
 */
let cache;
/** A film record with its AI read from data/local/ai, when this machine has one, and its page vs screen comparison */
function withSideFiles(raw) {
	const ai = join(AI_DIR, `${raw._id}.json`);
	const screen = join(SCREEN_DIR, `${raw._id}.json`);
	return {
		...raw,
		...(existsSync(ai) ? { enhancedAnalytics: JSON.parse(readFileSync(ai, 'utf8')) } : {}),
		...(existsSync(screen) ? { screen: JSON.parse(readFileSync(screen, 'utf8')) } : {}),
	};
}

export function loadFilms(dir = DATA_DIR) {
	if (cache && dir === DATA_DIR) return cache;
	const films = readdirSync(dir)
		.filter((f) => f.endsWith('.json'))
		.map((f) => normalizeFilm(withSideFiles(JSON.parse(readFileSync(join(dir, f), 'utf8')))))
		.sort((a, b) => (b.imdbRating ?? -1) - (a.imdbRating ?? -1) || (b.metascore ?? -1) - (a.metascore ?? -1) || a.title.localeCompare(b.title));
	const slugs = new Set();
	for (const f of films) {
		if (slugs.has(f.slug)) throw new Error(`Two films share the slug ${f.slug}`);
		slugs.add(f.slug);
	}
	films.forEach((f, i) => (f.popularity = i + 1));
	if (dir === DATA_DIR) {
		const rank = new Map(JSON.parse(readFileSync(SEARCH_RANK_FILE, 'utf8')).map((r, i) => [r.imdb, i + 1]));
		// A film added since the last npm run search-rank ranks last until it's rerun
		for (const f of films) f.searchRank = rank.get(f.imdbId) ?? Infinity;
	}
	if (dir === DATA_DIR) cache = films;
	return films;
}
