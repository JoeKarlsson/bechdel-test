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

test('year-chart axis labels never overlap, down to 320px', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop', 'Runs once; it sets its own widths');
	for (const width of [1280, 390, 320]) {
		await page.setViewportSize({ width, height: 800 });
		await page.goto('/numbers/');
		const overlaps = await page.evaluate(() =>
			[...document.querySelectorAll('.ychart .xaxis')].flatMap((axis) => {
				const boxes = [...axis.querySelectorAll('span')].filter((s) => s.offsetParent !== null).map((s) => s.getBoundingClientRect());
				return boxes.slice(1).filter((b, i) => b.left < boxes[i].right).map((b) => Math.round(b.left));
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
