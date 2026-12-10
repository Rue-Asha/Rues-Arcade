import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { clocktower } from '../src/lib/games/clocktower/engine.ts';
import { byId } from '../src/lib/games/clocktower/characters.ts';
import { F5, seated } from '../src/lib/games/clocktower/fixtures.ts';
import type { ClocktowerState } from '../src/lib/games/clocktower/types.ts';
import { seedClocktower } from './clocktower-session.ts';
import { live, seedRoster, settled } from './helpers.ts';

const NAMES = ['Alex', 'Bo', 'Cleo', 'Dani', 'Eli', 'Fey', 'Gus', 'Hana', 'Ida', 'Jo', 'Kai', 'Lu', 'Mo', 'Nia', 'Ole'];

const board = (n: number, seed = 1): ClocktowerState =>
	clocktower.init({ players: NAMES.slice(0, n).map((name) => ({ id: name.toLowerCase(), name })), config: {}, content: [], seed });

async function open(page: Page, state: ClocktowerState) {
	await seedRoster(page, NAMES.slice(0, state.seats.length));
	await seedClocktower(page, state);
	await page.goto('/spiele/clocktower/spielen');
	await expect(live(page).getByRole('heading', { name: 'Sitzordnung' })).toBeVisible();
}

const saved = (page: Page): Promise<ClocktowerState> =>
	page.evaluate(() => JSON.parse(localStorage.getItem('arcade:session:clocktower')!).state);

const seat = (page: Page, n: number) => live(page).locator(`[data-seat="${n}"]`);

const order = async (page: Page) => (await saved(page)).seats.map((s) => s.player.name);

test('Scenario: Swap two seats by tapping', async ({ page }) => {
	await open(page, board(7));
	await seat(page, 2).click();
	await seat(page, 5).click();

	await expect(seat(page, 2).locator('.name')).toHaveText('Eli');
	await expect(seat(page, 5).locator('.name')).toHaveText('Bo');
	expect(await order(page)).toEqual(['Alex', 'Eli', 'Cleo', 'Dani', 'Bo', 'Fey', 'Gus']);

	// numbers 1–7 run clockwise from the top
	const angles = await live(page).locator('[data-seat]').evaluateAll((els) => {
		const c = els[0].closest('[data-circle]')!.getBoundingClientRect();
		const cx = c.left + c.width / 2;
		const cy = c.top + c.height / 2;
		return els.map((el) => {
			const r = el.getBoundingClientRect();
			const a = (Math.atan2(r.left + r.width / 2 - cx, cy - (r.top + r.height / 2)) * 180) / Math.PI;
			return Math.round((a + 360) % 360);
		});
	});
	expect(angles[0]).toBeLessThanOrEqual(1);
	expect([...angles].sort((a, b) => a - b)).toEqual(angles);

	await page.reload();
	await expect(seat(page, 2).locator('.name')).toHaveText('Eli');
	await expect(seat(page, 5).locator('.name')).toHaveText('Bo');
});

test('Scenario: Drag a seat to a new place', async ({ page }) => {
	await open(page, board(7));
	const from = (await seat(page, 1).boundingBox())!;
	const to = (await seat(page, 4).boundingBox())!;
	await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
	await page.mouse.down();
	await page.mouse.move(from.x + from.width / 2 + 20, from.y + from.height / 2 + 20, { steps: 4 });
	await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
	await page.mouse.up();

	expect(await order(page)).toEqual(['Bo', 'Cleo', 'Dani', 'Alex', 'Eli', 'Fey', 'Gus']);
	await expect(seat(page, 4).locator('.name')).toHaveText('Alex');
	await expect(seat(page, 1).locator('.name')).toHaveText('Bo');
});

async function reveal(page: Page, state: ClocktowerState) {
	await seedRoster(page, state.seats.map((s) => s.player.name));
	await seedClocktower(page, state);
	await page.goto('/spiele/clocktower/spielen');
}

const show = (page: Page) => live(page).getByRole('button', { name: 'Rolle zeigen', exact: true });
const hide = (page: Page) => live(page).getByRole('button', { name: 'Verbergen & weitergeben', exact: true });
const text = (page: Page) => page.evaluate(() => document.body.textContent ?? '');

test('Scenario: Reload mid-reveal resumes hidden', async ({ page }) => {
	const state = seated(F5);
	await reveal(page, state);
	for (let i = 0; i < 2; i++) {
		await show(page).click();
		await hide(page).click();
	}
	await show(page).click();
	await expect(live(page).getByTestId('role-card')).toBeVisible();
	await page.reload();
	await expect(live(page).getByRole('heading', { name: 'Cleo', exact: true })).toBeVisible();
	await expect(show(page)).toBeVisible();
	await settled(page);
	await expect(page.locator('[data-testid="role-card"]')).toHaveCount(0);
	expect(await text(page)).not.toContain(byId[state.seats[2].character!].name);
});
