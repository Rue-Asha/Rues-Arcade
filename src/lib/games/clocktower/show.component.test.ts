import { describe, expect, it } from 'vitest';
import { dead, F5, F7, firstDay, seated } from './fixtures.ts';
import { all, type Host, mount, seatOf, styled } from './host.ts';
import { next, play, reveal } from './scenes.ts';
import type { ClocktowerState } from './types.ts';

const card = (screen: Host) => screen.getByTestId('show-card');
const bar = (screen: Host) => screen.getByTestId('show-bar');
const chip = (screen: Host, name: string) => screen.getByRole('button', { name, exact: true });
const pointed = () => all('[data-seat][data-pointed]');
const hint = (screen: Host) => screen.getByText('Tippe auf den Platz des Ziels.', { exact: true });

// the circle screen of the first step of `kind`, counted from where the night starts
function atStep(state: ClocktowerState, kind: string): ClocktowerState {
	const { screens, steps, at } = state.night!;
	const k = screens.findIndex((x) => x.screen === 'circle' && steps[x.step].kind === kind);
	expect(k, kind).toBeGreaterThan(-1);
	return play(state, next(k - at));
}

const night1 = (list: typeof F5) => reveal(seated(list));
// the day-1 grimoire ended at once: no execution, dusk of night 2
const night2 = (list: typeof F5, kill?: number) => {
	const day = firstDay(night1(list));
	return play(kill === undefined ? day : dead(day, kill), [{ type: 'endDay' }, { type: 'next' }]);
};

async function show(screen: Host, item: string, option?: string) {
	await chip(screen, item).click();
	if (option) await bar(screen).getByLabelText(item, { exact: true }).selectOptions(option);
	await bar(screen).getByRole('button', { name: 'Zeigen', exact: true }).click();
	await expect.element(card(screen)).toBeVisible();
}

describe('shown texts and marked seats', () => {
	it('Scenario: Seats are marked while a text is shown', async () => {
		styled();
		const { screen, game } = await mount(atStep(night1(F7), 'investigator'));
		const before = game.state;
		await show(screen, 'Charakter');
		const check = (n: number) => document.querySelectorAll(`[data-seat="${n}"] [data-badge="check"]`).length;
		expect(check(2)).toBe(0);
		for (const n of [2, 3, 6, 3]) await seatOf(screen, n).click();
		await expect.element(card(screen)).toBeVisible();
		await expect.element(seatOf(screen, 2)).toHaveAttribute('data-pointed', '');
		await expect.element(seatOf(screen, 6)).toHaveAttribute('data-pointed', '');
		await expect.element(seatOf(screen, 3)).not.toHaveAttribute('data-pointed');
		expect(pointed()).toHaveLength(2);
		for (const [n, marked] of [[2, true], [6, true], [3, false], [1, false]] as const) {
			expect(check(n), `seat ${n} check`).toBe(marked ? 1 : 0);
			const el = document.querySelector(`[data-seat="${n}"]`)!;
			const probe = document.createElement('i');
			probe.style.color = 'var(--gold)';
			el.append(probe);
			const gold = getComputedStyle(probe).color;
			probe.remove();
			expect(getComputedStyle(el).boxShadow.includes(gold), `seat ${n} gold ring`).toBe(marked);
		}
		expect(game.state).toBe(before);
	});

	it("Scenario: Closing the text gives taps back to the Imp's target", async () => {
		const { screen } = await mount(atStep(night2(F5), 'imp'));
		await expect.element(hint(screen)).toBeVisible();
		await show(screen, 'Ja');
		await seatOf(screen, 2).click();
		await seatOf(screen, 5).click();
		await expect.poll(() => pointed().length).toBe(2);
		await expect.element(hint(screen)).toBeVisible();

		await card(screen).click();
		await expect.element(card(screen)).not.toBeInTheDocument();
		await expect.poll(() => pointed().length).toBe(0);
		await seatOf(screen, 4).click();
		await expect.element(screen.getByText('Ziel: Dani (#4)', { exact: true })).toBeVisible();
		await expect.element(seatOf(screen, 4)).not.toHaveAttribute('data-pointed');
		await expect.element(seatOf(screen, 4)).toHaveAttribute('data-marked', '');
		expect(document.querySelectorAll('[data-seat="4"] [data-badge="check"]')).toHaveLength(0);
		expect(pointed()).toHaveLength(0);
	});

	it('Scenario: Dead seats can be marked but not targeted', async () => {
		const { screen } = await mount(atStep(night2(F7, 5), 'imp'));
		await show(screen, 'Ja');
		await seatOf(screen, 6).click();
		await expect.element(seatOf(screen, 6)).toHaveAttribute('data-pointed', '');
		await card(screen).click();
		await expect.element(card(screen)).not.toBeInTheDocument();
		await seatOf(screen, 6).click({ force: true });
		await expect.element(seatOf(screen, 6)).not.toHaveAttribute('data-pointed');
		await expect.element(seatOf(screen, 6)).not.toHaveAttribute('data-marked');
		await expect.element(hint(screen)).toBeVisible();
	});

	it('Scenario: Another text keeps the marks', async () => {
		const { screen } = await mount(atStep(night1(F7), 'investigator'));
		await show(screen, 'Zahl', '4');
		await seatOf(screen, 3).click();
		await show(screen, 'Ja');
		await expect.element(card(screen).getByText('Ja', { exact: true })).toBeVisible();
		expect(card(screen).getByText('4', { exact: true }).elements()).toHaveLength(0);
		await expect.element(seatOf(screen, 3)).toHaveAttribute('data-pointed', '');
	});

	it('Scenario: Leaving the step or reloading clears text and marks', async () => {
		const state = atStep(night2(F5), 'imp');
		for (const how of ['step', 'reload']) {
			let host = await mount(state);
			await seatOf(host.screen, 4).click();
			await expect.element(host.screen.getByText('Ziel: Dani (#4)', { exact: true })).toBeVisible();
			await show(host.screen, 'Ja');
			await seatOf(host.screen, 3).click();
			await expect.poll(() => pointed().length).toBe(1);
			if (how === 'step') {
				await host.screen.getByRole('button', { name: 'Weiter', exact: true }).click();
				await expect.element(host.screen.getByRole('heading', { name: 'Schlaf wieder ein', exact: true })).toBeVisible();
				await host.screen.getByRole('button', { name: 'Zurück', exact: true }).click();
			} else {
				host = await mount(host.game.state);
			}
			await expect.poll(() => all('[data-circle]').length, { message: how }).toBe(1);
			expect(card(host.screen).elements(), how).toHaveLength(0);
			expect(pointed(), how).toHaveLength(0);
			await expect.element(host.screen.getByText('Ziel: Dani (#4)', { exact: true })).toBeVisible();
		}
	});
});
