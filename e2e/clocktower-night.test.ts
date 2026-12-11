import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { F5, seated } from '../src/lib/games/clocktower/fixtures.ts';
import type { ClocktowerState } from '../src/lib/games/clocktower/types.ts';
import { play, seedClocktower } from './clocktower-session.ts';

const reveal = (s: ClocktowerState) => play(s, s.seats.flatMap(() => [{ type: 'show' as const }, { type: 'hide' as const }]));
const night1 = (s = seated(F5)) => reveal(s);

async function open(page: Page, state: ClocktowerState) {
	await seedClocktower(page, state);
	await page.goto('/spiele/clocktower/spielen');
}

// n times "Weiter" from the dusk screen of night 1, a step being four screens
const next = (n: number) => Array.from({ length: n }, () => ({ type: 'next' as const }));

// The Drunk (seat 2, Bo) believes Empath; seat 1 is the red herring, seat 4 the Demon. Screen 1 is the Poisoner's wake.
const drunkNight = () => play(night1(seated(['washerwoman', 'drunk', 'poisoner', 'imp', 'fortune-teller'], { believed: 'empath', redHerring: 0 })), next(1));
// seat -> [accessible name while held, icon]
const heldNames = ['Platz 1, Alex, Washerwoman', 'Platz 2, Bo, Drunk', 'Platz 3, Cleo, Poisoner', 'Platz 4, Dani, Imp', 'Platz 5, Eli, Fortune Teller'];
const notes = [
	['Drunk (glaubt: Empath)', 'Bo (#2)'],
	['Red Herring', 'Alex (#1)'],
	['Dämon', 'Dani (#4)']
];
const hidden = ['Drunk (glaubt: Empath)', 'Red Herring', 'Dämon'];

async function centre(page: Page) {
	const box = (await page.getByRole('button', { name: 'Grimoire', exact: true }).boundingBox())!;
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('Scenario: Grimoire visible only while held', async ({ page }) => {
	await open(page, drunkNight());
	for (const t of hidden) await expect(page.getByText(t, { exact: true })).toHaveCount(0);
	await expect(page.locator('[data-seat]')).toHaveCount(0);

	const { x, y } = await centre(page);
	await page.mouse.move(x, y);
	await page.mouse.down();
	const grimoire = page.locator('[data-grimoire]');
	await expect(grimoire).toBeVisible();
	for (const name of heldNames) {
		const seat = grimoire.getByRole('button', { name, exact: true });
		await expect(seat, name).toBeVisible();
		await expect(seat.locator('svg.icon'), name).toHaveCount(1);
		await expect(seat.locator('.tag'), name).toHaveCount(0);
	}
	await expect(grimoire.locator('.tag')).toHaveCount(0);
	// the Drunk shows the Drunk's icon in its team colour, not the believed Empath
	await expect(grimoire.locator('[data-seat="2"] svg.icon')).toHaveClass(/outsider/);
	for (const [note, seat] of notes) {
		const line = grimoire.getByText(note, { exact: true });
		await expect(line, note).toBeVisible();
		await expect(line.locator('..').getByText(seat, { exact: true }), note).toBeVisible();
	}
	await page.mouse.up();
	for (const t of hidden) await expect(page.getByText(t, { exact: true })).toHaveCount(0);
	await expect(page.locator('[data-seat]')).toHaveCount(0);
	await expect(page.locator('[data-grimoire]')).toHaveCount(0);
});

test('Scenario: Release outside the button hides the grimoire', async ({ page }) => {
	await open(page, drunkNight());
	const { x, y } = await centre(page);
	await page.mouse.move(x, y);
	await page.mouse.down();
	await expect(page.getByText('Drunk (glaubt: Empath)', { exact: true })).toBeVisible();
	await page.mouse.move(x, Math.max(10, y - 300), { steps: 4 });
	await page.mouse.up();
	await expect(page.getByText('Drunk (glaubt: Empath)', { exact: true })).toHaveCount(0);
});
