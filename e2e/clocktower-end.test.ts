import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import type { ClocktowerState } from '../src/lib/games/clocktower/types.ts';
import { seedClocktower } from './clocktower-session.ts';
import { live } from './helpers.ts';
import { goodWin } from './walks/clocktower-end.ts';

async function open(page: Page, state: ClocktowerState) {
	await seedClocktower(page, state);
	await page.goto('/spiele/clocktower/spielen');
	await expect(live(page).getByRole('heading', { name: 'Das Spiel ist vorbei', exact: true })).toBeVisible();
}

const weiter = (page: Page) => live(page).getByRole('button', { name: 'Weiter', exact: true });
const session = (page: Page) => page.evaluate(() => localStorage.getItem('arcade:session:clocktower'));

test('Scenario: Reload on the teaser keeps it hidden', async ({ page }) => {
	await open(page, goodWin());
	await page.reload();
	await expect(live(page).getByRole('heading', { name: 'Das Spiel ist vorbei', exact: true })).toBeVisible();
	await expect(weiter(page)).toBeVisible();
	await expect(live(page).getByTestId('winner')).toHaveCount(0);
	const text = (await live(page).innerText()).toLowerCase();
	for (const word of ['gut', 'böse', 'dämon']) expect(text, word).not.toContain(word);
});

test('Scenario: Session cleared only on leaving', async ({ page }) => {
	await open(page, goodWin());
	await weiter(page).click();
	await expect(live(page).getByTestId('winner')).toBeVisible();

	await page.reload();
	await expect(live(page).getByTestId('winner')).toHaveText('Das Gute gewinnt');
	expect(await session(page)).not.toBeNull();

	await live(page).getByRole('button', { name: 'Zurück zum Start', exact: true }).click();
	await expect(page).toHaveURL(/\/spiele\/clocktower$/);
	expect(await session(page)).toBeNull();
	await expect(page.getByRole('button', { name: 'Weiterspielen' })).toHaveCount(0);
});
