import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { slides } from '../src/lib/games/clocktower/deck.ts';
import { seedRoster, settled } from './helpers.ts';

// The deck reads only localStorage (roster and count), so phone and desktop never share state.
const list = slides(9);
const M = list.length;
const at = (id: string) => list.findIndex((s) => s.id === id);
const crew = (n: number) => Array.from({ length: n }, (_, i) => `Spieler ${i + 1}`);

const progress = (page: Page) => page.getByTestId('deck-progress');

async function openDeck(page: Page, n = 9) {
	await seedRoster(page, crew(n));
	await page.evaluate((c) => localStorage.setItem('arcade:count:clocktower', String(c)), n);
	await page.goto('/spiele/clocktower/erklaerung');
	await expect(progress(page)).toHaveText(`1 / ${M}`);
	await settled(page);
}

// slides are reached by key presses in one burst; only the end waits for the transitions
async function forward(page: Page, times: number) {
	for (let i = 0; i < times; i++) await page.keyboard.press('ArrowRight');
	await settled(page);
}

test('Scenario: Deck closes to the start screen', async ({ page }) => {
	await openDeck(page);
	for (const index of [0, 11, M - 1]) {
		await page.goto('/spiele/clocktower/erklaerung');
		await expect(progress(page)).toHaveText(`1 / ${M}`);
		await settled(page);
		await forward(page, index);
		await expect(progress(page)).toHaveText(`${index + 1} / ${M}`);
		await page.getByRole('button', { name: 'Schließen', exact: true }).click();
		await expect(page).toHaveURL(/\/spiele\/clocktower$/);
		await expect(page.getByRole('heading', { name: 'Blood on the Clocktower', level: 1 })).toBeVisible();
	}
});

test('Scenario: Deck follows the chosen count', async ({ page }) => {
	await openDeck(page, 12);
	await forward(page, at('town'));
	const nums = async () =>
		Promise.all(['townsfolk', 'outsider', 'minion', 'demon'].map((t) => page.getByTestId(`count-${t}`).innerText()));
	expect(await nums()).toEqual(['7', '2', '2', '1']);

	await page.getByRole('button', { name: 'Schließen', exact: true }).click();
	await expect(page).toHaveURL(/\/spiele\/clocktower$/);
	const less = page.getByRole('group', { name: 'Spielerzahl', exact: true }).getByRole('button', { name: 'Weniger', exact: true });
	for (let i = 0; i < 3; i++) await less.click();
	await expect(page.getByTestId('count')).toHaveText('9');
	await page.getByRole('link', { name: 'Erklärung', exact: true }).click();
	await expect(progress(page)).toHaveText(`1 / ${M}`);
	await settled(page);
	await forward(page, at('town'));
	expect(await nums()).toEqual(['5', '2', '1', '1']);
});
