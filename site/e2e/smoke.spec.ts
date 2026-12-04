import { test, expect, type Locator } from '@playwright/test';
import { PAGE_TYPES } from './pages';

for (const [name, path] of Object.entries(PAGE_TYPES)) {
	test(`${name} loads with no errors and no failed requests`, async ({ page }) => {
		const problems: string[] = [];
		page.on('console', (m) => {
			// The 404 page answers with a 404 on purpose
			if (m.type() === 'error' && !(name.startsWith('not found') && m.text().includes('404'))) problems.push(m.text());
		});
		page.on('pageerror', (e) => problems.push(e.message));
		page.on('requestfailed', (r) => problems.push(`failed: ${r.url()}`));

		await page.goto(path);
		await expect(page.locator('h1')).toHaveCount(1);
		await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
		await page.evaluate(async () => {
			for (let y = 0; y < document.body.scrollHeight; y += 800) {
				window.scrollTo(0, y);
				await new Promise((r) => setTimeout(r, 30));
			}
		});
		await page.waitForLoadState('networkidle');
		expect(problems).toEqual([]);
	});
}

test('the film page leads with the verdict', async ({ page }) => {
	await page.goto('/films/gone-girl-2014/');
	await expect(page.locator('.verdict-stamp')).toHaveText('Passes the Bechdel test');
	await expect(page.getByRole('heading', { name: 'The Bechdel test' })).toBeVisible();
	await expect(page.locator('.score-n')).toContainText('3');
	await page.goto('/films/fight-club-1999/');
	await expect(page.locator('.verdict-stamp')).toHaveText('Fails the Bechdel test');
});

test('a film from the shelf opens its page', async ({ page }) => {
	await page.goto('/');
	await page.locator('.tape a').first().click();
	await expect(page).toHaveURL(/\/films\/[a-z0-9-]+\/$/);
	await expect(page.locator('.verdict-stamp')).toBeVisible();
});

test('old hash links from the previous site forward to the new pages', async ({ page }) => {
	await page.goto('/#/film/690e3cd1ce1ff7c7d64a74f6');
	await expect(page).toHaveURL(/\/films\/gone-girl-2014\/$/);
	await page.goto('/#/about');
	await expect(page).toHaveURL(/\/about\/$/);
	await page.goto('/#/film/000000000000000000000000');
	await expect(page.locator('[data-shelf]')).toBeVisible();
});

test('the scene timeline explains a group of scenes on focus, and the arrow keys move along it', async ({ page }) => {
	await page.goto('/films/gone-girl-2014/');
	const bars = page.locator('[data-timeline] button');
	await bars.first().focus();
	await expect(page.locator('[data-readout] .readout-title')).toHaveText(/^Scenes? 1/);
	await expect(page.locator('[data-readout]')).toContainText('Women');
	await page.keyboard.press('ArrowRight');
	await expect(bars.nth(1)).toBeFocused();
	await expect(bars.nth(1)).toHaveAttribute('aria-pressed', 'true');
	await expect(bars.first()).toHaveAttribute('tabindex', '-1');
});

// A folded body is hidden="until-found" (so find-in-page still reaches it) and
// takes no height. offsetHeight, since the tilted panels give even an empty
// box a few pixels of bounding box.
async function expectFolded(body: Locator, folded: boolean) {
	if (folded) {
		await expect(body).toHaveAttribute('hidden', 'until-found');
		await expect(body).toHaveJSProperty('offsetHeight', 0);
	} else {
		await expect(body).not.toHaveAttribute('hidden');
		await expect(body).toBeVisible();
	}
}

test('exhibits fold on phones, without animating shut on load', async ({ page }, info) => {
	await page.goto('/films/gone-girl-2014/');
	const open = info.project.name === 'desktop';
	const button = page.getByRole('heading', { name: /^Exhibit A: / }).getByRole('button');
	await expect(button).toHaveAttribute('aria-expanded', String(open));
	await expectFolded(page.locator('#ex-scene-body'), !open);
	await expect(page.locator('html')).toHaveAttribute('data-folds-ready', '');
	// Nothing animates on first paint: the folds land closed instead of shrinking
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('with reduced motion on a phone, no fold starts a transition on load', async ({ page }, info) => {
	test.skip(info.project.name === 'desktop', 'the finger fade only applies to touch screens');
	await page.emulateMedia({ reducedMotion: 'reduce' });
	// Count transitions as they start, since a 150ms one may be over before the page is checked
	await page.addInitScript(() => {
		(window as unknown as { foldTransitions: number }).foldTransitions = 0;
		document.addEventListener('transitionrun', (e) => {
			if ((e.target as Element).classList?.contains('fold-body')) (window as unknown as { foldTransitions: number }).foldTransitions++;
		});
	});
	await page.goto('/films/gone-girl-2014/');
	await expect(page.locator('html')).toHaveAttribute('data-folds-ready', '');
	expect(await page.evaluate(() => (window as unknown as { foldTransitions: number }).foldTransitions)).toBe(0);
});

test('an exhibit is a heading with a button that folds its body', async ({ page }) => {
	await page.goto('/films/gone-girl-2014/');
	// The heading keeps its name without the + or − mark, and screen readers can jump to it
	const heading = page.getByRole('heading', { name: /^Exhibit A: the passing scenes?$/ });
	await expect(heading).toHaveCount(1);
	const button = heading.getByRole('button');
	const body = page.locator('#ex-scene-body');
	const wasOpen = (await button.getAttribute('aria-expanded')) === 'true';
	await button.click();
	await expect(button).toHaveAttribute('aria-expanded', String(!wasOpen));
	await expectFolded(body, wasOpen);
	await button.press('Enter');
	await expect(button).toHaveAttribute('aria-expanded', String(wasOpen));
	await expectFolded(body, !wasOpen);
});

test('without JavaScript, every exhibit is open and its title is plain text', async ({ browser }) => {
	const context = await browser.newContext({ javaScriptEnabled: false });
	const page = await context.newPage();
	await page.goto('/films/gone-girl-2014/');
	await expect(page.locator('#ex-scene-body')).toBeVisible();
	await expect(page.locator('h3[data-fold] button')).toHaveCount(0);
	await context.close();
});

test('a finger anywhere on the timeline picks the nearest group of scenes', async ({ page }, info) => {
	test.skip(info.project.name === 'desktop', 'Touch only');
	await page.goto('/films/gone-girl-2014/');
	const chart = page.locator('[data-timeline]');
	await chart.scrollIntoViewIfNeeded();
	const box = (await chart.boundingBox())!;
	await page.touchscreen.tap(box.x + box.width / 2, box.y + 4);
	const pressed = page.locator('[data-timeline] button[aria-pressed="true"]');
	await expect(pressed).toHaveCount(1);
	const bar = (await pressed.boundingBox())!;
	expect(Math.abs(bar.x + bar.width / 2 - (box.x + box.width / 2))).toBeLessThan(bar.width + 4);
});

test('a mistyped page address suggests the nearest page', async ({ page }) => {
	await page.goto('/abuot/');
	await expect(page.getByRole('link', { name: 'About' }).last()).toBeVisible();
	await expect(page.locator('[data-suggest] a')).toHaveAttribute('href', '/about/');
});

test('the plain 404 offers the six best-known films, and a film address does not', async ({ page }) => {
	await page.goto('/no-such-page/');
	const row = page.getByRole('region', { name: 'Best known on the shelf' });
	await expect(row.locator('.tape')).toHaveCount(6);
	for (const href of await row.locator('.tape a').evaluateAll((links) => links.map((a) => a.getAttribute('href')))) {
		expect(href).toMatch(/^\/films\/[a-z0-9-]+\/$/);
	}
	await expect(row.getByRole('link', { name: /^Browse all [\d,]+ films$/ })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Browse all the films' })).toBeHidden();
	await page.goto('/films/the-man-who-knew-too-much-1934/');
	await expect(page.locator('[data-film-name]')).toBeVisible();
	await expect(page.locator('.best-known')).toBeHidden();
	await expect(page.getByRole('link', { name: 'Browse all the films' })).toBeVisible();
});

test('a film address the shelf lacks names the film and offers the nearest and searches', async ({ page }) => {
	await page.goto('/films/the-man-who-knew-too-much-1934/');
	await expect(page.locator('[data-film-name]')).toHaveText('The Man Who Knew Too Much (1934)');
	await expect(page.locator('.near a').first()).toHaveAttribute('href', '/films/the-man-who-knew-too-much-1956/');
	await expect(page.getByLabel('Search the shelf')).toHaveValue('The Man Who Knew Too Much');
	await expect(page.getByRole('link', { name: 'Search bechdeltest.com for The Man Who Knew Too Much' })).toHaveAttribute(
		'href',
		'https://bechdeltest.com/search/?term=The+Man+Who+Knew+Too+Much',
	);
	await expect(page.locator('.stamp')).toBeHidden();
});

test('a film address matching a shelf film of the same year asks instead of saying it is unchecked', async ({ page }) => {
	await page.goto('/films/star-wars-1977/');
	await expect(page.locator('[data-same-year] a')).toHaveAttribute('href', '/films/star-wars-episode-iv-a-new-hope-1977/');
	await expect(page.locator('[data-unchecked]')).toBeHidden();
	await expect(page.locator('.page-title')).toHaveText('Different address');
	await expect(page.locator('a[href^="https://bechdeltest.com"]')).toBeHidden();
});

test('an address that might be random names no film', async ({ page }) => {
	for (const path of ['/films/asdf123/', '/films/war-dogs/', '/films/x-1/']) {
		await page.goto(path);
		await expect(page.getByText("This page doesn't exist."), path).toBeVisible();
		await expect(page.locator('[data-film]'), path).toBeHidden();
		await expect(page.locator('a[href^="https://bechdeltest.com"]'), path).toBeHidden();
		await expect(page.getByLabel('Search the shelf'), path).toHaveValue('');
	}
});

test('the long pages open a contents list whose links reach every section', async ({ page }) => {
	for (const path of ['/numbers/', '/about/']) {
		await page.goto(path);
		await page.locator('details.contents summary').click();
		const links = page.locator('details.contents a');
		expect(await links.count()).toBeGreaterThan(5);
		for (const href of await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')!))) {
			await expect(page.locator(href), `${path}${href}`).toHaveCount(1);
		}
	}
});

test('the posters beside a title can be paused, and hold still for reduced motion', async ({ page, browser }) => {
	await page.goto('/genres/horror/');
	const pause = page.getByRole('button', { name: 'Pause' });
	await pause.click();
	await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();

	const still = await browser.newPage({ reducedMotion: 'reduce' });
	await still.goto('/genres/horror/');
	await expect(still.locator('.bloom canvas')).toBeVisible();
	await expect(still.locator('.bloom-pause')).toBeHidden();
	await still.close();

	// Too few posters to read as a shelf: no posters at all
	await page.goto('/directors/aaron-sorkin/');
	await expect(page.locator('.bloom')).toHaveCount(0);
});

test('on a phone, the poster bloom cycles at most 40 posters', async ({ page }, testInfo) => {
	test.skip(testInfo.project.name !== 'pixel', 'phone width only');
	// Posters that never arrive make the bloom reach for the next one, and the
	// next, until it has asked for its whole pool: all 120 before the cap
	const requested = new Set<string>();
	await page.route('**/w185/**', (route) => {
		requested.add(route.request().url());
		return route.abort();
	});
	await page.clock.install();
	await page.goto('/genres/drama/');
	await expect(page.locator('.bloom-pause')).toBeVisible();
	await page.clock.runFor(5_000);
	const { bloom, tapes } = await page.evaluate(() => ({
		bloom: (JSON.parse(document.querySelector<HTMLElement>('[data-poster-bloom]')!.dataset.posterBloom!) as { src: string }[]).map((p) => p.src),
		tapes: [...document.querySelectorAll('img')].flatMap((img) => img.srcset.split(',').map((s) => s.trim().split(' ')[0])),
	}));
	expect(bloom.length).toBeGreaterThan(40);
	const bloomOnly = [...requested].filter((url) => bloom.includes(url) && !tapes.includes(url));
	expect(bloomOnly.length).toBeGreaterThan(0);
	expect(bloomOnly.length).toBeLessThanOrEqual(40);
});
