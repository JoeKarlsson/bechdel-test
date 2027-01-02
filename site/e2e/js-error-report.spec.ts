import { expect, test } from '@playwright/test';

// A visitor's browser, not a bot, so analytics.ts loads Plausible and its error reporter
test.use({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' });

test('an error after Plausible has loaded still reaches it as JS Error', async ({ page }, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'One browser is enough for the event wiring');
	await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
	// Like the real script: it takes over window.plausible and replays the queue once, so a call
	// into the old queue after this point is never sent
	await page.route('https://plausible.joekarlsson.io/js/**', (route) =>
		route.fulfill({
			contentType: 'text/javascript',
			body: `(function () {
				var queue = (window.plausible && window.plausible.q) || [];
				window.sentToPlausible = [];
				window.plausible = function (name) { window.sentToPlausible.push(name); };
				queue.forEach(function (args) { window.plausible.apply(null, args); });
			})();`,
		}),
	);
	await page.goto('/');
	await page.waitForFunction(() => 'sentToPlausible' in window);
	// A page transition the browser drops must not use up the one report each page gets
	await page.evaluate(async () => {
		const settled = new Promise((resolve) => addEventListener('unhandledrejection', resolve, { once: true }));
		document.startViewTransition(() => {}).skipTransition();
		await settled;
	});
	expect(await page.evaluate(() => (window as unknown as { sentToPlausible: string[] }).sentToPlausible)).not.toContain('JS Error');
	await page.evaluate(() =>
		dispatchEvent(new ErrorEvent('error', { message: 'e2e check', filename: `${location.origin}/_astro/app.js`, lineno: 1 })),
	);
	expect(await page.evaluate(() => (window as unknown as { sentToPlausible: string[] }).sentToPlausible)).toContain('JS Error');
});
