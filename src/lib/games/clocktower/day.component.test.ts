import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { characters } from './characters.ts';
import { F7, seated } from './fixtures.ts';
import { all, fakeClock, type Host, mount, reduceMotion, seatOf, seatTime, styled } from './host.ts';
import { atTimer, day1, ghost, ghostless, nightEnd, play, votes } from './scenes.ts';
import type { ClocktowerState } from './types.ts';

const NAMES = ['Alex', 'Bo', 'Cleo', 'Dani', 'Eli', 'Fey', 'Gus', 'Hana'];
const F8 = [...F7, 'soldier' as const];
const SHORT = 300;

const button = (screen: Host, name: string) => screen.getByRole('button', { name, exact: true });
const heading = (screen: Host, name: string) => screen.getByRole('heading', { name, exact: true });
const dialog = (screen: Host) => screen.getByRole('dialog');
const under = () => document.querySelector('[data-under]')?.getAttribute('data-under') ?? null;
const handAngle = () => Number.parseFloat((document.querySelector('[data-hand]') as HTMLElement).style.getPropertyValue('--angle'));
const lit = () => all('[data-seat][data-marked]').map((el) => Number(el.dataset.seat));

async function nominate(screen: Host, nominee: number) {
	await seatOf(screen, nominee).click();
	await dialog(screen).getByRole('button', { name: 'Nominieren', exact: true }).click();
}

async function toClock(screen: Host, nominee: number, nominator: number) {
	await nominate(screen, nominee);
	await seatOf(screen, nominator).click();
	await expect.element(button(screen, 'Abstimmung beginnen')).toBeVisible();
}

describe('day screens', () => {
	it('Scenario: Circle shows seats, alive and ghost votes', async () => {
		styled('day');
		const { screen } = await mount(ghostless(ghost(day1(seated(F7)), 1), 4));
		await expect.element(seatOf(screen, 7)).toBeVisible();

		const seats = all('[data-seat]').map((el) => {
			const r = el.getBoundingClientRect();
			return { n: Number(el.dataset.seat), x: r.left + r.width / 2, y: r.top + r.height / 2, text: el.textContent!.replace(/\s+/g, ' ').trim() };
		});
		expect(seats.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7]);
		const cx = seats.reduce((a, s) => a + s.x, 0) / seats.length;
		const cy = seats.reduce((a, s) => a + s.y, 0) / seats.length;
		const angle = (s: { x: number; y: number }) => ((Math.atan2(s.x - cx, cy - s.y) * 180) / Math.PI + 360) % 360;
		expect(Math.min(...seats.map((s) => s.y))).toBeCloseTo(seats[0].y, 0);
		expect(Math.abs(seats[0].x - cx)).toBeLessThan(2);
		const angles = seats.map(angle);
		for (let i = 1; i < angles.length; i++) expect(angles[i]).toBeGreaterThan(angles[i - 1]);
		seats.forEach((s, i) => expect(s.text).toContain(NAMES[i]));

		await expect.element(screen.getByRole('button', { name: 'Platz 2, Bo, tot, Stimme', exact: true })).toBeVisible();
		await expect.element(screen.getByRole('button', { name: 'Platz 5, Eli, tot, keine Stimme', exact: true })).toBeVisible();
		// the unused badge shows the plain glyph, the spent one is struck through
		const badges = [2, 5].map((n) => {
			const el = document.querySelector(`[data-seat="${n}"] [data-badge="ghost"]`)!;
			return { spent: el.hasAttribute('data-spent'), fill: getComputedStyle(el).backgroundColor, glyph: el.querySelector('svg')!.innerHTML };
		});
		expect(badges.map((b) => b.spent)).toEqual([false, true]);
		expect(badges[0].fill).not.toEqual(badges[1].fill);
		expect(badges[0].glyph).not.toEqual(badges[1].glyph);
		await expect.element(seatOf(screen, 2)).toHaveAttribute('data-ghost', '');
		await expect.element(seatOf(screen, 5)).not.toHaveAttribute('data-ghost');

		const text = document.body.innerText.toLowerCase();
		for (const c of characters) expect(text, c.name).not.toContain(c.name.toLowerCase());
	});

	it('Scenario: No grimoire by day', async () => {
		const { screen } = await mount(day1(seated(F7)));
		await expect.element(seatOf(screen, 1)).toBeVisible();
		expect(screen.getByText(/Grimoire/i).elements()).toHaveLength(0);
		expect(screen.getByRole('button', { name: /Grimoire/i }).elements()).toHaveLength(0);
	});

	it("Scenario: Dawn shows the night's deaths", async () => {
		const dawn2 = (deaths: number[]) =>
			nightEnd(play(day1(seated(F8)), [{ type: 'execute', seat: 1 }, { type: 'next' }]), deaths);

		let host = await mount(dawn2([2]));
		await expect.element(heading(host.screen, 'Alle aufwachen')).toBeVisible();
		await button(host.screen, 'Weiter').click();
		await expect.element(heading(host.screen, 'Cleo ist gestorben')).toBeVisible();
		await expect.element(seatOf(host.screen, 3)).toHaveAttribute('data-dead', '');
		await expect.element(seatOf(host.screen, 3)).toHaveClass(/dying/);
		await host.screen.unmount();

		host = await mount(dawn2([]));
		await button(host.screen, 'Weiter').click();
		await expect.element(heading(host.screen, 'Niemand ist gestorben')).toBeVisible();
		expect(all('.dying')).toHaveLength(0);
	});

	it('Scenario: Day timer dialog', async () => {
		const { screen } = await mount(atTimer(seated(F7)));
		const minutes = screen.getByTestId('minutes');
		await expect.element(minutes).toHaveTextContent('8 min');
		// Enter on a focused button taps it, so one call stands for many taps
		button(screen, 'Minute weniger').element().focus();
		await userEvent.keyboard('{Enter}'.repeat(8));
		await expect.element(minutes).toHaveTextContent('1 min');
		button(screen, 'Minute mehr').element().focus();
		await userEvent.keyboard('{Enter}'.repeat(60));
		await expect.element(minutes).toHaveTextContent('59 min');

		await button(screen, 'Ohne Timer').click();
		await expect.element(seatOf(screen, 1)).toBeVisible();
		expect(screen.getByTestId('timer').elements()).toHaveLength(0);
	});

	it('Scenario: Timer reads Zeit um at zero and never blocks', async () => {
		const run = fakeClock();
		const { screen } = await mount(day1(seated(F7), 1));
		await expect.element(screen.getByTestId('timer')).toHaveTextContent('1:00');
		await run(61_000);
		await expect.element(screen.getByTestId('timer')).toHaveTextContent('Zeit um');
		await toClock(screen, 3, 1);
		await expect.element(heading(screen, 'Alex nominiert Cleo')).toBeVisible();
		await expect.element(screen.getByTestId('timer')).toHaveTextContent('Zeit um');
		await button(screen, 'Zurück').click();
		await button(screen, 'Tag beenden').click();
		await dialog(screen).getByRole('button', { name: 'Ja, Tag beenden', exact: true }).click();
		await expect.element(heading(screen, 'Heute wird niemand hingerichtet')).toBeVisible();
	});

	it('Scenario: Unavailable choices show a reason', async () => {
		const state = ghost(
			play(day1(seated(F7)), [
				{ type: 'nominee', seat: 2 }, { type: 'nominate', nominator: 1 }, { type: 'vote' }, { type: 'swept' },
				{ type: 'confirm' }, { type: 'next' }
			]),
			3
		);
		const { screen } = await mount(state);
		await seatOf(screen, 3).click();
		await expect.element(dialog(screen).getByRole('button', { name: 'Nominieren', exact: true })).toBeDisabled();
		await expect.element(dialog(screen).getByText('heute schon nominiert', { exact: true })).toBeVisible();
		await dialog(screen).getByRole('button', { name: 'Schließen', exact: true }).click();
		await expect.element(dialog(screen)).not.toBeInTheDocument();

		await nominate(screen, 5);
		await expect.element(heading(screen, 'Wer nominiert Eli?')).toBeVisible();
		await expect.element(seatOf(screen, 2)).toHaveAttribute('aria-disabled', 'true');
		await expect.element(seatOf(screen, 2)).toHaveAttribute('title', 'hat heute schon nominiert');
		await expect.element(seatOf(screen, 4)).toHaveAttribute('aria-disabled', 'true');
		await expect.element(seatOf(screen, 4)).toHaveAttribute('title', 'ist tot');
		await expect.element(seatOf(screen, 1)).toHaveAttribute('aria-disabled', 'false');
		await expect.element(screen.getByText('Bo: hat heute schon nominiert', { exact: true })).toBeVisible();
		await expect.element(screen.getByText('Dani: ist tot', { exact: true })).toBeVisible();

		await seatOf(screen, 4).click({ force: true });
		await expect.element(heading(screen, 'Wer nominiert Eli?')).toBeVisible();
	});

	it('Scenario: Zurück cancels the nomination unused', async () => {
		const { screen } = await mount(day1(seated(F7)));
		await nominate(screen, 2);
		await button(screen, 'Zurück').click();
		await expect.element(seatOf(screen, 2)).toBeEnabled();

		await nominate(screen, 2);
		await seatOf(screen, 1).click();
		await expect.element(button(screen, 'Abstimmung beginnen')).toBeVisible();
		await button(screen, 'Zurück').click();

		await seatOf(screen, 2).click();
		await expect.element(dialog(screen).getByRole('button', { name: 'Nominieren', exact: true })).toBeEnabled();
		await dialog(screen).getByRole('button', { name: 'Nominieren', exact: true }).click();
		await expect.element(seatOf(screen, 1)).toHaveAttribute('aria-disabled', 'false');
		expect(screen.getByText('Alex: hat heute schon nominiert', { exact: true }).elements()).toHaveLength(0);
	});

	// 7 players, seat 7 dead (6 alive, threshold 3); Bo's nomination of Cleo with 3 votes put Cleo on the block, high 3
	const voting = () =>
		play(ghost(day1(seated(F7), 5), 6), [
			{ type: 'nominee', seat: 2 }, { type: 'nominate', nominator: 1 }, { type: 'vote' }, { type: 'swept' },
			{ type: 'count', votes: 3 }, { type: 'confirm' }, { type: 'next' }
		]);

	it('Scenario: Clock points at the nominee', async () => {
		const { screen } = await mount(voting());
		await toClock(screen, 4, 1);
		await expect.element(button(screen, 'Zurück')).toBeVisible();
		await expect.element(screen.getByText('Nötig: 3', { exact: true })).toBeVisible();
		await expect.element(screen.getByText('Höchststand: 3', { exact: true })).toBeVisible();
		expect(handAngle()).toBeCloseTo((3 * 360) / 7, 1);
	});

	it('Scenario: Real short sweep marks votes', async () => {
		seatTime(SHORT);
		const run = fakeClock();
		const { screen } = await mount(day1(seated(F7)));
		await toClock(screen, 3, 1);
		await button(screen, 'Abstimmung beginnen').click();
		await expect.poll(() => all('[data-sweep]').length).toBe(1);

		// the first seat after the nominee (seat 3) is seat 4; seat 5 is not in the hand's sector yet
		await run(1);
		await expect.poll(under).toBe('4');
		await seatOf(screen, 5).click({ force: true });
		await expect.element(seatOf(screen, 5)).not.toHaveAttribute('data-marked');
		await run(SHORT);
		await expect.poll(under).toBe('5');
		await seatOf(screen, 5).click();
		await run(SHORT);
		await expect.poll(under).toBe('6');
		await screen.getByRole('button', { name: /^Platz 5,/ }).element().focus();
		await userEvent.keyboard(' ');
		await expect.poll(lit).toEqual([5, 6]);

		await run(SHORT * 4);
		await expect.poll(under).toBe('3');
		await run(SHORT);
		await expect.element(screen.getByTestId('count')).toHaveTextContent('2');
		expect(lit()).toEqual([5, 6]);
		// the hand is back on the nominee's seat
		expect(handAngle()).toBeCloseTo((2 * 360) / 7, 1);
	});

	it('Scenario: Dead without ghost vote cannot be marked', async () => {
		seatTime(SHORT);
		const run = fakeClock();
		const { screen } = await mount(ghostless(day1(seated(F7)), 4));
		await toClock(screen, 3, 1);
		await button(screen, 'Abstimmung beginnen').click();
		await run(1);
		await expect.element(seatOf(screen, 5)).toHaveAttribute('aria-label', 'Platz 5, Eli, tot, keine Stimme');
		await expect.poll(under).toBe('4');
		await seatOf(screen, 4).click();
		await expect.element(seatOf(screen, 4)).toHaveAttribute('data-marked', '');
		await run(SHORT);
		await expect.poll(under).toBe('5');
		await expect.element(seatOf(screen, 5)).toHaveAttribute('title', 'keine Stimme');
		await seatOf(screen, 5).click({ force: true });
		await userEvent.keyboard(' ');
		await expect.element(seatOf(screen, 5)).not.toHaveAttribute('data-marked');
	});

	it('Scenario: Reduced motion hand jumps', async () => {
		reduceMotion();
		seatTime(SHORT);
		const run = fakeClock();
		const { screen } = await mount(day1(seated(F7)));
		await toClock(screen, 3, 1);
		await button(screen, 'Abstimmung beginnen').click();
		const moving = () => (document.querySelector('[data-hand]') as SVGElement).getAnimations().filter((a) => a.playState === 'running').length;
		const lightOn = () => document.querySelector('[data-circle] [data-sector]')?.getAttribute('data-sector');
		await run(1);
		// seat 3 is the nominee, so seat 4 holds the first sector and the hand points at its centre
		await expect.poll(lightOn).toBe('4');
		expect(handAngle()).toBeCloseTo((3 * 360) / 7, 1);
		expect(moving()).toBe(0);
		await run(SHORT);
		await expect.poll(lightOn).toBe('5');
		expect(handAngle()).toBeCloseTo((4 * 360) / 7, 1);
		expect(moving()).toBe(0);
	});

	it('Scenario: Timer keeps running during a vote', async () => {
		const run = fakeClock();
		const { screen } = await mount(day1(seated(F7), 5));
		await toClock(screen, 3, 1);
		const secs = () => {
			const [m, s] = document.querySelector('[data-testid="timer"]')!.textContent!.split(':').map(Number);
			return m * 60 + s;
		};
		await button(screen, 'Abstimmung beginnen').click();
		await run(1);
		await expect.poll(() => all('[data-sweep]').length).toBe(1);
		const before = secs();
		await run(5_000);
		await expect.poll(secs).toBe(before - 5);
		expect(all('[data-sweep]')).toHaveLength(1);
		// the sweep of 7 seats ends inside the minute, the count is still part of the vote
		await run(55_000);
		await expect.element(heading(screen, 'Stimmen zählen')).toBeVisible();
		await expect.poll(secs).toBe(before - 60);
	});

	const block = (state: ClocktowerState, nominee: number, nominator: number, count: number) => play(state, votes(nominee, nominator, count));

	it('Scenario: Block holder marked on the circle', async () => {
		const first = block(day1(seated(F7)), 3, 0, 4);
		let host = await mount(first);
		expect(all('[data-block]')).toHaveLength(1);
		await expect.element(seatOf(host.screen, 4)).toHaveAttribute('data-block', '');
		expect(all('[data-badge="block"]')).toHaveLength(1);
		expect(document.querySelector('[data-seat="4"] [data-badge="block"]')).not.toBeNull();
		await expect.element(host.screen.getByTestId('block-card')).toMatchTextContent('Dani');
		await host.screen.unmount();

		host = await mount(block(first, 5, 1, 5));
		expect(all('[data-block]')).toHaveLength(1);
		await expect.element(seatOf(host.screen, 6)).toHaveAttribute('data-block', '');
		expect(all('[data-badge="block"]')).toHaveLength(1);
		expect(document.querySelector('[data-seat="6"] [data-badge="block"]')).not.toBeNull();
		await expect.element(host.screen.getByTestId('block-card')).toMatchTextContent('Fey');
	});

	it('Scenario: Seat actions name no character', async () => {
		const { screen } = await mount(ghost(day1(seated(F7)), 1));
		const noNames = () => {
			const text = document.querySelector('dialog')!.innerText.toLowerCase();
			for (const c of characters) expect(text, c.name).not.toContain(c.name.toLowerCase());
		};
		const choose = (name: string) => dialog(screen).getByRole('button', { name, exact: true });

		await seatOf(screen, 1).click();
		for (const name of ['Nominieren', 'Sofort hinrichten', 'Ist gestorben']) await expect.element(choose(name)).toBeVisible();
		expect(choose('Lebt doch').elements()).toHaveLength(0);
		noNames();
		await choose('Schließen').click();

		await seatOf(screen, 2).click();
		for (const name of ['Lebt doch', 'Geisterstimme weg']) await expect.element(choose(name)).toBeVisible();
		expect(choose('Sofort hinrichten').elements()).toHaveLength(0);
		noNames();

		await choose('Geisterstimme weg').click();
		await expect.element(seatOf(screen, 2)).not.toHaveAttribute('data-ghost');
		await seatOf(screen, 2).click();
		await choose('Geisterstimme zurück').click();
		await expect.element(seatOf(screen, 2)).toHaveAttribute('data-ghost', '');
		await seatOf(screen, 2).click();
		await choose('Lebt doch').click();
		await expect.element(seatOf(screen, 2)).not.toHaveAttribute('data-dead');

		await seatOf(screen, 3).click();
		await choose('Ist gestorben').click();
		await expect.element(seatOf(screen, 3)).toHaveAttribute('data-dead', '');
		await expect.element(button(screen, 'Tag beenden')).toBeVisible();

		await seatOf(screen, 4).click();
		await choose('Sofort hinrichten').click();
		await expect.element(heading(screen, 'Dani wird hingerichtet')).toBeVisible();
		await expect.element(seatOf(screen, 4)).toHaveAttribute('data-dead', '');
	});

	const withBlock = () => block(day1(seated(F7)), 3, 0, 4);

	it('Scenario: Tag beenden executes the block holder', async () => {
		const { screen, game } = await mount(withBlock());
		await button(screen, 'Tag beenden').click();
		await expect.element(dialog(screen).getByText('Dani wird hingerichtet.', { exact: true })).toBeVisible();
		await dialog(screen).getByRole('button', { name: 'Ja, Tag beenden', exact: true }).click();
		await expect.element(heading(screen, 'Dani wird hingerichtet')).toBeVisible();
		await expect.element(seatOf(screen, 4)).toHaveAttribute('data-dead', '');
		await button(screen, 'Weiter').click();
		await expect.poll(() => game.state.phase.kind).toBe('night');
		expect(game.state.seats.filter((s) => s.alive)).toHaveLength(6);
		expect(game.state.night!.number).toBe(2);
	});

	it('Scenario: No execution after a tie or without nominations', async () => {
		const endDay = async (screen: Host) => {
			await button(screen, 'Tag beenden').click();
			await dialog(screen).getByRole('button', { name: 'Ja, Tag beenden', exact: true }).click();
		};
		const tie = block(withBlock(), 5, 1, 4);
		let host = await mount(tie);
		expect(all('[data-block]')).toHaveLength(0);
		await endDay(host.screen);
		await expect.element(heading(host.screen, 'Heute wird niemand hingerichtet')).toBeVisible();
		expect(all('[data-dead]')).toHaveLength(0);
		await host.screen.unmount();

		host = await mount(day1(seated(F7)));
		await endDay(host.screen);
		await expect.element(heading(host.screen, 'Heute wird niemand hingerichtet')).toBeVisible();
		expect(all('[data-dead]')).toHaveLength(0);
	});
});
