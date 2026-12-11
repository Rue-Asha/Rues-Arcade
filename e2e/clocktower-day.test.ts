import { expect, test } from './fixtures.ts';
import { F7, seated } from '../src/lib/games/clocktower/fixtures.ts';
import { atTimer, T0 } from './walks/clocktower-day.ts';
import { seedClocktower } from './clocktower-session.ts';
import { live } from './helpers.ts';

test('Scenario: Reload keeps the remaining time', async ({ page }) => {
	await page.clock.install({ time: T0 });
	await seedClocktower(page, atTimer(seated(F7)));
	await page.goto('/spiele/clocktower/spielen');
	const minutes = live(page).getByTestId('minutes');
	await expect(minutes).toHaveText('8 min');
	// the clock runs on its own after install; from here only runFor moves it
	await page.clock.pauseAt(T0 + 30_000);
	const less = live(page).getByRole('button', { name: 'Minute weniger', exact: true });
	for (let i = 0; i < 3; i++) await less.click();
	await expect(minutes).toHaveText('5 min');
	await live(page).getByRole('button', { name: 'Timer starten', exact: true }).click();
	await expect(page.getByTestId('timer')).toHaveText('5:00');

	await page.clock.runFor(120_000);
	await page.reload();
	const left = async () => {
		const [m, sec] = ((await live(page).getByTestId('timer').textContent()) ?? '').split(':').map(Number);
		return m * 60 + sec;
	};
	await expect.poll(left).toBeLessThanOrEqual(180);
	await expect.poll(left).toBeGreaterThan(175);
});
