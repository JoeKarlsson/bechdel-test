import { test, expect } from '@playwright/test';
import { layoutSample, PAGE_TYPES } from './pages';

// One test per width, so they run in parallel
for (const width of [390, 320]) {
	test(`no page scrolls sideways at ${width}px`, async ({ page }, info) => {
		test.skip(info.project.name !== 'desktop', 'Runs once; it sets its own phone widths');
		test.setTimeout(120_000);
		await page.setViewportSize({ width, height: 800 });
		const wide: string[] = [];
		for (const path of layoutSample()) {
			await page.goto(path);
			const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
			if (overflow > 0) wide.push(`${path} (+${overflow})`);
		}
		expect(wide).toEqual([]);
	});
}

test('every page shares one header: same nav position, and text pages put the title in the same place', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop', 'Measured at one viewport');
	const measure = async (path: string) => {
		await page.goto(path);
		return page.evaluate(() => {
			const nav = document.querySelector('nav[aria-label="Main"]')!.getBoundingClientRect();
			const h1 = document.querySelector('h1')!;
			return {
				nav: [Math.round(nav.top), Math.round(nav.right)],
				h1Top: Math.round(h1.getBoundingClientRect().top + window.scrollY),
				h1Size: getComputedStyle(h1).fontSize,
			};
		});
	};
	const home = await measure('/');
	const film = await measure('/films/gone-girl-2014/');
	const text: (readonly [string, Awaited<ReturnType<typeof measure>>])[] = [];
	for (const p of ['/numbers/', '/about/', '/case-study/', '/privacy/', '/no-such-page/']) text.push([p, await measure(p)] as const);

	for (const m of [film, ...text.map(([, m]) => m)]) expect(m.nav).toEqual(home.nav);
	const [, first] = text[0];
	for (const [path, m] of text) {
		expect.soft(m.h1Top, `h1 top on ${path}`).toBe(first.h1Top);
		expect.soft(m.h1Size, `h1 size on ${path}`).toBe(first.h1Size);
	}
});

test('on phones, every control and stand-alone link is at least 44px tall', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop', 'Runs once; it sets its own phone width');
	test.setTimeout(120_000);
	await page.setViewportSize({ width: 390, height: 844 });
	const small: string[] = [];
	for (const path of Object.values(PAGE_TYPES)) {
		await page.goto(path);
		small.push(
			...(await page.evaluate(() =>
				[...document.querySelectorAll<HTMLElement>('a, button, summary, select, input')]
					.filter((el) => {
						const r = el.getBoundingClientRect();
						// Chart bars are exempt: a finger picks them from anywhere on the chart
						if (!r.width || !r.height || el.closest('.timeline, .years')) return false;
						// So is a link inside a sentence (WCAG 2.5.8)
						const block = el.closest('p, li, td, figcaption');
						if (block && block.textContent!.trim() !== el.textContent!.trim()) return false;
						return r.height < 44;
					})
					.map((el) => `${location.pathname} ${el.tagName.toLowerCase()} "${el.textContent!.trim().slice(0, 30)}" ${Math.round(el.getBoundingClientRect().height)}px`),
			)),
		);
	}
	expect(small).toEqual([]);
});

test('at 2560px, everything but the film hero stays in the centered column', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop', 'Runs once; it sets its own width');
	await page.setViewportSize({ width: 2560, height: 1440 });
	const wide: string[] = [];
	for (const path of Object.values(PAGE_TYPES)) {
		await page.goto(path);
		wide.push(
			...(await page.evaluate(() =>
				[...document.querySelectorAll<HTMLElement>('main > *, main > * > *')]
					.filter((el) => !el.closest('.hero') && el.getBoundingClientRect().width > 1240 + 80)
					.map((el) => `${location.pathname} ${el.tagName.toLowerCase()}.${el.className.split(' ')[0]} ${Math.round(el.getBoundingClientRect().width)}px`),
			)),
		);
	}
	expect(wide).toEqual([]);
});

test("a chart's axis-end labels reach the chart's right edge", async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop', 'Measured at one viewport');
	// A long film, so the timeline and page vs screen strips run the full exhibit width
	await page.goto('/films/schindler-s-list-1994/');
	const gaps = await page.evaluate(() =>
		[...document.querySelectorAll<HTMLElement>('.axis-ends')]
			.filter((ends) => ends.offsetParent !== null)
			.map((ends) => {
				// the labels sit right under their chart, so the last one ends where the chart does
				const chart = ends.previousElementSibling!.getBoundingClientRect();
				return Math.round(chart.right - ends.lastElementChild!.getBoundingClientRect().right);
			}),
	);
	expect(gaps.length).toBeGreaterThan(0);
	for (const gap of gaps) expect(Math.abs(gap)).toBeLessThan(4);
});

test('the header nav is one row, or two rows of two on small phones, at full size', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop', 'Runs once; it sets its own widths');
	for (const [width, perRow] of [[320, [2, 2]], [390, [2, 2]], [430, [4]], [600, [4]]] as const) {
		await page.setViewportSize({ width, height: 800 });
		await page.goto('/');
		await page.evaluate(() => document.fonts.ready);
		const nav = await page.evaluate(() => {
			const links = [...document.querySelectorAll('.site-header nav a')];
			const rows = new Map<number, number>();
			for (const a of links) rows.set(Math.round(a.getBoundingClientRect().top), (rows.get(Math.round(a.getBoundingClientRect().top)) ?? 0) + 1);
			return { perRow: [...rows.values()], fontSize: getComputedStyle(links[0]).fontSize };
		});
		expect(nav.perRow, `at ${width}px`).toEqual(perRow);
		expect(nav.fontSize, `at ${width}px`).toBe('20px');
	}
});

test('year-chart axis labels keep 8px apart, down to 320px', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop', 'Runs once; it sets its own widths');
	for (const width of [1280, 390, 320]) {
		await page.setViewportSize({ width, height: 800 });
		await page.goto('/numbers/');
		const overlaps = await page.evaluate(() =>
			[...document.querySelectorAll('.ychart .xaxis')].flatMap((axis) => {
				const boxes = [...axis.querySelectorAll('span')].filter((s) => s.offsetParent !== null).map((s) => s.getBoundingClientRect());
				return boxes.slice(1).filter((b, i) => b.left - boxes[i].right < 8).map((b) => Math.round(b.left));
			}),
		);
		expect(overlaps, `at ${width}px`).toEqual([]);
	}
});

test('a hub page title fits its column, even beside the posters', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop', 'Runs once; it sets its own widths');
	for (const width of [1280, 1024, 320]) {
		await page.setViewportSize({ width, height: 800 });
		await page.goto('/stars/arnold-schwarzenegger/');
		const overrun = await page.evaluate(() => {
			const title = document.querySelector('h1')!;
			const text = document.createRange();
			text.selectNodeContents(title);
			return Math.round(text.getBoundingClientRect().right - title.getBoundingClientRect().right);
		});
		expect(overrun, `at ${width}px`).toBeLessThanOrEqual(0);
	}
});

test('the year charts quote only the points they mark, in the title and for screen readers', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop', 'Measured at one viewport');
	await page.goto('/numbers/');
	const charts = await page.evaluate(() =>
		[...document.querySelectorAll('.ychart')].map((chart) => ({
			title: chart.querySelector('.ychart-title')!.textContent!,
			summary: chart.querySelector('.sr-only')!.textContent!,
			marks: [...chart.querySelectorAll('.mark-label')].map((m) => m.textContent!.trim()),
		})),
	);
	expect(charts.length).toBeGreaterThan(0);
	for (const chart of charts) {
		const marked = chart.marks.flatMap((m) => m.split(': '));
		// percentages and "around <year>", not a decade like "the 1970s"
		for (const value of chart.title.match(/\d+%|(?<=around )\d{4}/g) ?? []) expect(marked, chart.title).toContain(value);
		for (const mark of chart.marks) {
			const [year, value] = mark.split(': ');
			expect(chart.summary).toContain(`${value} around ${year}`);
		}
	}
});

test('bar chart values stay inside their row on a 320px phone', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop', 'Runs once; it sets its own width');
	await page.setViewportSize({ width: 320, height: 800 });
	await page.goto('/numbers/');
	const overruns = await page.evaluate(() =>
		[...document.querySelectorAll('.hb-value')]
			.filter((v) => {
				// the text, which can run out of its box
				const text = document.createRange();
				text.selectNodeContents(v);
				return text.getBoundingClientRect().right > v.closest('.hbars')!.getBoundingClientRect().right + 0.5;
			})
			.map((v) => v.textContent),
	);
	expect(overruns).toEqual([]);
});

for (const width of [320, 360, 390]) {
	test(`tape labels fit at ${width}px: no title clipped, and the score never splits`, async ({ page }, info) => {
		test.skip(info.project.name !== 'desktop', 'Runs once; it sets its own phone widths');
		await page.setViewportSize({ width, height: 800 });
		for (const path of ['/', '/no-such-page/']) {
			await page.goto(path);
			// Anton swaps in late; measuring the fallback font (wider on Linux CI) would fail falsely
			await page.evaluate(() => document.fonts.ready);
			const problems = await page.locator('.tape').evaluateAll((tapes) =>
				tapes.flatMap((tape) => {
					const title = tape.querySelector<HTMLElement>('.title')!;
					const out: string[] = [];
					// The layout makes room on small phones, never smaller text (DECISIONS.md, 2026-12-04)
					if (getComputedStyle(title).fontSize !== '17px') out.push(`${title.textContent} is ${getComputedStyle(title).fontSize}, not 17px`);
					if (title.scrollWidth > title.clientWidth) out.push(`${title.textContent} is clipped`);
					// A word split over two lines ("INTERSTELLA / R") has boxes on two line tops; a break after a hyphen is fine
					const text = title.firstChild!;
					for (const match of text.textContent!.matchAll(/[^\s-]+/g)) {
						const word = document.createRange();
						word.setStart(text, match.index);
						word.setEnd(text, match.index + match[0].length);
						const lines = new Set([...word.getClientRects()].map((r) => Math.round(r.top)));
						if (lines.size > 1) out.push(`"${match[0]}" breaks mid-word`);
					}
					for (const part of tape.querySelectorAll<HTMLElement>('.year, .score')) {
						if (part.getClientRects().length !== 1) out.push(`"${part.textContent}" splits across lines`);
					}
					if (!tape.querySelector('.score')) out.push(`${title.textContent} has no score`);
					return out;
				}),
			);
			expect(problems, path).toEqual([]);
		}
	});
}
