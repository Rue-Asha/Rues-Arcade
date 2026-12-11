import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { F7, seated } from '../src/lib/games/clocktower/fixtures.ts';
import type { ClocktowerState } from '../src/lib/games/clocktower/types.ts';
import { seedClocktower } from './clocktower-session.ts';
import { live } from './helpers.ts';
import { day1, T0 } from './walks/clocktower-day.ts';

async function open(page: Page, state: ClocktowerState) {
	await seedClocktower(page, state);
	await page.goto('/spiele/clocktower/spielen');
	await expect(live(page)).toBeVisible();
}

test('Scenario: Last minute warns without blocking', async ({ page }) => {
	const timer = live(page).getByTestId('timer');
	const block = () => timer.locator('xpath=..');
	await page.clock.install({ time: T0 });
	await open(page, day1(seated(F7), 2));
	await expect(timer).toBeVisible();
	// the clock runs on its own after install; from here only runFor moves it
	await page.clock.pauseAt(T0 + 30_000);
	await page.clock.runFor(1_000);
	await expect(timer).toHaveText('1:29');
	await expect(block()).not.toHaveClass(/late/);

	await page.clock.runFor(30_000);
	await expect(timer).toHaveText('0:59');
	await expect(block()).toHaveClass(/late/);
	await live(page).getByRole('button', { name: 'Tag beenden', exact: true }).click();
	await expect(page.getByRole('dialog').getByRole('heading', { name: 'Tag beenden?', exact: true })).toBeVisible();
	await page.getByRole('dialog').getByRole('button', { name: 'Weiter beraten', exact: true }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
});
