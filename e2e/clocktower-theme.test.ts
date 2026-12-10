import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { seedRoster } from './helpers.ts';

// Blood on the Clocktower keeps roster and count in localStorage only, so phone and desktop never share state.
const crew = (n: number) => Array.from({ length: n }, (_, i) => `Spieler ${i + 1}`);
const html = (page: Page) => page.locator('html');

async function toPlay(page: Page) {
	await seedRoster(page, crew(5));
	await page.goto('/spiele/clocktower');
	await page.getByRole('button', { name: "Los geht's", exact: true }).click();
	await page.getByRole('button', { name: 'Spiel starten', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Spiel beenden', exact: true })).toBeVisible();
}

const fonts = (page: Page) =>
	page.evaluate(() => ({
		body: getComputedStyle(document.body).fontFamily,
		heading: getComputedStyle(document.querySelector('main h1, main h2')!).fontFamily
	}));

test('Scenario: Theme only on Clocktower routes', async ({ page, request }) => {
	// the server already sends the theme, so the first paint needs no script
	const served = await (await request.get('/spiele/clocktower')).text();
	const tag = served.match(/<html[^>]*>/)![0];
	expect(tag).toContain('data-theme="clocktower"');
	expect(tag).toContain('data-variant="night"');
	expect(served).not.toContain('%arcade');
	const home = await (await request.get('/')).text();
	expect(home.match(/<html[^>]*>/)![0]).not.toContain('data-theme');
	expect(home).not.toContain('%arcade');

	await seedRoster(page, crew(5));

	for (const path of ['/spiele/clocktower', '/spiele/clocktower/lobby', '/spiele/clocktower/erklaerung']) {
		await page.goto(path);
		await expect(page.locator('main h1, main h2').first(), path).toBeVisible();
		await expect(html(page), path).toHaveAttribute('data-theme', 'clocktower');
		const f = await fonts(page);
		expect(f.heading, path).toContain('IM Fell English SC');
		expect(f.body, path).toContain('Alegreya Sans');
	}

	await toPlay(page);
	await expect(page).toHaveURL(/\/spiele\/clocktower\/spielen$/);
	await expect(html(page)).toHaveAttribute('data-theme', 'clocktower');
	const play = await fonts(page);
	expect(play.heading).toContain('IM Fell English SC');
	expect(play.body).toContain('Alegreya Sans');

	for (const path of ['/', '/spiele/imposter']) {
		await page.goto(path);
		await expect(page.locator('main h1, main h2').first(), path).toBeVisible();
		await expect(html(page), path).not.toHaveAttribute('data-theme');
	}
});

const tile = (page: Page) => page.getByRole('link', { name: /Blood on the Clocktower/ });
const brand = (page: Page) => page.getByRole('link', { name: "Rue's Arcade" });

test('Scenario: Navigation without View Transitions', async ({ page }) => {
	await page.addInitScript(() => {
		Object.defineProperty(document, 'startViewTransition', { value: undefined, configurable: true });
	});
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await seedRoster(page, crew(5));
	await page.goto('/');
	expect(await page.evaluate(() => 'startViewTransition' in document && !!document.startViewTransition)).toBe(false);

	await tile(page).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Blood on the Clocktower' })).toBeVisible();
	await expect(html(page)).toHaveAttribute('data-theme', 'clocktower');
	await expect(html(page)).toHaveAttribute('data-variant', 'night');

	await page.getByRole('button', { name: "Los geht's", exact: true }).click();
	await expect(page).toHaveURL(/\/spiele\/clocktower\/lobby$/);
	await expect(page.getByRole('button', { name: 'Spiel starten', exact: true })).toBeVisible();
	await expect(html(page)).toHaveAttribute('data-theme', 'clocktower');

	await brand(page).click();
	await expect(page).toHaveURL(/\/$/);
	await expect(tile(page)).toBeVisible();
	await expect(html(page)).not.toHaveAttribute('data-theme');
	await expect(html(page)).not.toHaveAttribute('data-variant');
	expect(errors).toEqual([]);
});

test('Scenario: Back button leaves Clocktower', async ({ page }) => {
	await seedRoster(page, crew(5));
	await page.goto('/');
	await tile(page).click();
	await expect(html(page)).toHaveAttribute('data-theme', 'clocktower');

	await page.goBack();
	await expect(page).toHaveURL(/\/$/);
	await expect(tile(page)).toBeVisible();
	await expect(html(page)).not.toHaveAttribute('data-theme');
	await expect(html(page)).not.toHaveAttribute('data-variant');
});
