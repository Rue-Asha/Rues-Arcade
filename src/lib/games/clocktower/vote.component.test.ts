import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { F7, seated } from './fixtures.ts';
import { all, fakeClock, type Host, mount, seatOf, seatTime } from './host.ts';
import { day1, play } from './scenes.ts';

const SHORT = 300;
const button = (screen: Host, name: string) => screen.getByRole('button', { name, exact: true });
const dialog = (screen: Host) => screen.getByRole('dialog');
const under = () => document.querySelector('[data-under]')?.getAttribute('data-under') ?? null;
const handAngle = () => Number.parseFloat((document.querySelector('[data-hand]') as HTMLElement).style.getPropertyValue('--angle'));
const lit = () => all('[data-seat][data-marked]').map((el) => Number(el.dataset.seat));

// seat 1 nominates seat 4 of 7; the sweep runs 5, 6, 7, 1, 2, 3, 4 on a clock that stands still until the test moves it
async function sweepOnSeat4(ms = SHORT) {
	seatTime(ms);
	const run = fakeClock();
	const host = await mount(day1(seated(F7)));
	const { screen } = host;
	await seatOf(screen, 4).click();
	await dialog(screen).getByRole('button', { name: 'Nominieren', exact: true }).click();
	await seatOf(screen, 1).click();
	await button(screen, 'Abstimmung beginnen').click();
	await expect.poll(() => all('[data-sweep]').length).toBe(1);
	await run(1);
	await expect.poll(under).toBe('5');
	return { ...host, run };
}

describe('voting clock', () => {
	it('Scenario: Hand turns at a constant speed', async () => {
		const { run } = await sweepOnSeat4(400);
		const angles: number[] = [];
		for (let k = 0; k < 7; k++) {
			angles.push(handAngle());
			if (k < 6) await run(400);
		}
		// each sector's end boundary: (nominee + 1.5 + k) · 360/7, so every step is 360/7 degrees
		angles.forEach((a, k) => expect(a).toBeCloseTo(((3 + 1.5 + k) * 360) / 7, 1));
		for (let k = 1; k < 7; k++) expect(angles[k] - angles[k - 1]).toBeCloseTo(360 / 7, 1);
	});

	it("Scenario: The hand's sector lights up", async () => {
		const { run } = await sweepOnSeat4();
		await run(SHORT);
		await expect.poll(under).toBe('6');

		const wedge = () => {
			const sectors = all('[data-circle] [data-sector]');
			expect(sectors).toHaveLength(1);
			const el = sectors[0];
			const [cx, cy, ax, ay, bx, by] = el.getAttribute('d')!.match(/-?\d+(?:\.\d+)?/g)!.map(Number).filter((_, i) => [0, 1, 2, 3, 9, 10].includes(i));
			const deg = (x: number, y: number) => ((Math.atan2(x - cx, cy - y) * 180) / Math.PI + 360) % 360;
			return {
				seat: Number(el.getAttribute('data-sector')),
				from: deg(ax, ay),
				to: deg(bx, by),
				hidden: el.getAttribute('aria-hidden'),
				events: getComputedStyle(el.closest('svg')!).pointerEvents,
				pathEvents: getComputedStyle(el).pointerEvents
			};
		};
		for (const n of [6, 7]) {
			await expect.poll(() => all('[data-circle] [data-sector]')[0]?.getAttribute('data-sector')).toBe(String(n));
			const w = wedge();
			expect(w.seat).toBe(n);
			expect(w.hidden).toBe('true');
			expect(w.events === 'none' || w.pathEvents === 'none').toBe(true);
			const centre = ((n - 1) * 360) / 7;
			expect((w.from + 360 - (centre - 180 / 7 + 360)) % 360).toBeCloseTo(0, 0);
			expect((w.to - w.from + 360) % 360).toBeCloseTo(360 / 7, 0);
			if (n === 6) await run(SHORT);
		}
	});

	it("Scenario: Only the seat in the hand's sector can vote", async () => {
		const { screen, game, run } = await sweepOnSeat4();
		await run(SHORT);
		await expect.poll(under).toBe('6');

		for (const n of [2, 5]) {
			await expect.element(seatOf(screen, n)).toHaveAttribute('aria-disabled', 'true');
			await expect.element(seatOf(screen, n)).toHaveAttribute('title', 'Zeiger ist woanders');
			await seatOf(screen, n).click({ force: true });
			await expect.element(seatOf(screen, n)).not.toHaveAttribute('data-marked');
		}
		const check = (n: number) => document.querySelectorAll(`[data-seat="${n}"] [data-badge="check"]`).length;
		await expect.element(seatOf(screen, 6)).toHaveAttribute('aria-disabled', 'false');
		await seatOf(screen, 6).click();
		await expect.element(seatOf(screen, 6)).toHaveAttribute('data-marked', '');
		await expect.poll(() => check(6)).toBe(1);
		await seatOf(screen, 6).click();
		await expect.element(seatOf(screen, 6)).not.toHaveAttribute('data-marked');
		await expect.poll(() => check(6)).toBe(0);
		await seatOf(screen, 6).click();
		await expect.element(seatOf(screen, 6)).toHaveAttribute('data-marked', '');
		expect(lit()).toEqual([6]);

		await run(SHORT * 7);
		await expect.element(screen.getByTestId('count')).toHaveTextContent('1');
		expect(lit()).toEqual([6]);
		expect(game.state.today!.nominations[0].voters).toEqual([5]);
	});

	it("Scenario: Space votes only for the seat in the hand's sector", async () => {
		const { screen, run } = await sweepOnSeat4();
		await run(SHORT);
		await expect.poll(under).toBe('6');

		await expect.element(seatOf(screen, 2)).toHaveAttribute('aria-disabled', 'true');
		seatOf(screen, 2).element().focus();
		await userEvent.keyboard(' ');
		await expect.element(seatOf(screen, 6)).toHaveAttribute('data-marked', '');
		await expect.element(seatOf(screen, 2)).not.toHaveAttribute('data-marked');
	});

	// seats 5 and 6 voted in the sweep, count 2, on the confirm screen
	const counted = () =>
		play(day1(seated(F7)), [
			{ type: 'nominee', seat: 2 }, { type: 'nominate', nominator: 0 }, { type: 'vote' },
			{ type: 'mark', seat: 4, on: true }, { type: 'mark', seat: 5, on: true }, { type: 'swept' }
		]);

	it('Scenario: Confirm toggles votes by tapping seats', async () => {
		const { screen, game } = await mount(counted());
		const count = screen.getByTestId('count');
		await expect.element(count).toHaveTextContent('2');
		await seatOf(screen, 2).click();
		await expect.element(seatOf(screen, 2)).toHaveAttribute('data-marked', '');
		await expect.element(count).toHaveTextContent('3');
		await seatOf(screen, 5).click();
		await expect.element(seatOf(screen, 5)).not.toHaveAttribute('data-marked');
		await expect.element(count).toHaveTextContent('2');
		expect(button(screen, 'Stimme mehr').elements()).toHaveLength(0);
		expect(button(screen, 'Stimme weniger').elements()).toHaveLength(0);

		await button(screen, 'Bestätigen').click();
		await expect.element(button(screen, 'Bestätigen')).not.toBeInTheDocument();
		const saved = game.state.today!.nominations[0];
		expect(saved.votes).toBe(2);
		expect(saved.voters).toEqual([1, 5]);
	});

	it('Scenario: Missed tap in the sweep is corrected in the confirm step', async () => {
		const { screen, game, run } = await sweepOnSeat4();
		await run(SHORT);
		await expect.poll(under).toBe('6');
		await seatOf(screen, 3).click({ force: true });
		await expect.element(seatOf(screen, 3)).not.toHaveAttribute('data-marked');
		await seatOf(screen, 6).click();

		await run(SHORT * 7);
		await expect.element(screen.getByRole('heading', { name: 'Stimmen zählen', exact: true })).toBeVisible();
		const count = screen.getByTestId('count');
		await expect.element(count).toHaveTextContent('1');
		expect(lit()).toEqual([6]);
		expect(button(screen, 'Stimme mehr').elements()).toHaveLength(0);

		await seatOf(screen, 3).click();
		await expect.element(seatOf(screen, 3)).toHaveAttribute('data-marked', '');
		await expect.element(count).toHaveTextContent('2');
		await button(screen, 'Bestätigen').click();
		await expect.element(button(screen, 'Bestätigen')).not.toBeInTheDocument();
		const saved = game.state.today!.nominations[0];
		expect(saved.votes).toBe(2);
		expect(saved.voters).toEqual([2, 5]);
	});
});
