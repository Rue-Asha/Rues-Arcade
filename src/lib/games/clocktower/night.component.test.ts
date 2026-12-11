import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { byId } from './characters.ts';
import { dead, F15, F5, F7, firstDay, seated, voted } from './fixtures.ts';
import { all, type Host, mount, reduceMotion, seatOf } from './host.ts';
import { info } from './info.ts';
import { next, play, reveal } from './scenes.ts';

const NAMES = ['Alex', 'Bo', 'Cleo', 'Dani', 'Eli', 'Fey', 'Gus', 'Hana', 'Ida', 'Jo', 'Kai', 'Lu', 'Mo', 'Nia', 'Ole'];

const night1 = (s = seated(F5)) => reveal(s);
// the day-1 grimoire ended at once: no execution, dusk of night 2
const night2 = (s = seated(F5)) => play(firstDay(reveal(s)), [{ type: 'endDay' }, { type: 'next' }]);

const button = (screen: Host, name: string) => screen.getByRole('button', { name, exact: true });
const heading = (screen: Host, name: string) => screen.getByRole('heading', { name, exact: true });
const weiter = (screen: Host) => button(screen, 'Weiter');
const skip = (screen: Host) => button(screen, 'Überspringen');
const chip = button;
const bar = (screen: Host) => screen.getByTestId('show-bar');
const card = (screen: Host) => screen.getByTestId('show-card');
const dialog = (screen: Host) => screen.getByRole('dialog');
const marked = () => all('[data-seat][data-marked]');

describe('night screens', () => {
	it('Scenario: Night starts with Alle schlafen ein', async () => {
		for (const state of [night1(), night2()]) {
			const { screen } = await mount(state);
			await expect.element(heading(screen, 'Alle schlafen ein')).toBeVisible();
			const shown = document.body.innerText;
			for (const name of [...NAMES, 'Poisoner', 'Washerwoman', 'Empath', 'Imp', 'Fortune Teller']) expect(shown).not.toContain(name);
			await weiter(screen).click();
			await expect.element(screen.getByText(/^Wecke /)).toBeVisible();
		}
	});

	it('Scenario: Storyteller declares the winner at night', async () => {
		const { screen, game } = await mount(night1());
		await button(screen, 'Spiel ist entschieden').click();
		await expect.element(dialog(screen).getByRole('button', { name: 'Gut', exact: true })).toBeVisible();
		await dialog(screen).getByRole('button', { name: 'Böse', exact: true }).click();
		await expect.element(heading(screen, 'Das Spiel ist vorbei')).toBeVisible();
		expect(game.state.winner).toBe('evil');
		expect(game.state.phase.kind).toBe('over');
	});

	// seat 11 (Kai) is the Saint of the 15-player fixture, executed on day 1
	const saintDusk = () => play(voted(firstDay(reveal(seated(F15))), 10, 0, 8), [{ type: 'endDay' }, { type: 'next' }]);

	it('dusk questions come after Weiter and end the game on an answer', async () => {
		const { screen, game } = await mount(saintDusk());
		await weiter(screen).click();
		await expect.element(heading(screen, 'Wirkte seine Fähigkeit?')).toBeVisible();
		await expect.element(screen.getByText('Saint · Kai (#11)', { exact: true })).toBeVisible();
		expect(weiter(screen).elements()).toHaveLength(0);
		await button(screen, 'Ja').click();
		await expect.element(heading(screen, 'Das Spiel ist vorbei')).toBeVisible();
		expect(game.state.phase.kind).toBe('over');
	});

	it('dusk questions answered no lead to the first waking step', async () => {
		const { screen } = await mount(saintDusk());
		await weiter(screen).click();
		await button(screen, 'Nein').click();
		await expect.element(screen.getByText(/^Wecke /)).toBeVisible();
	});

	// F5, night 1: Poisoner (Cleo), Washerwoman (Alex), Empath (Bo), Fortune Teller (Eli); the Empath's wake is screen 9
	const atEmpath = (s = night1()) => play(s, next(9));

	it('Scenario: Each waking step is four screens', async () => {
		const { screen } = await mount(atEmpath());
		await expect.element(heading(screen, 'Wecke Bo (#2)')).toBeVisible();
		await expect.element(screen.getByText('Empath', { exact: true })).toBeVisible();
		await expect.element(screen.getByText(byId.empath.hint, { exact: true })).toBeVisible();

		await weiter(screen).click();
		await expect.element(screen.getByTestId('role-card').getByRole('heading', { name: 'Empath', exact: true })).toBeVisible();

		await weiter(screen).click();
		await expect.poll(() => all('[data-circle]').length).toBe(1);
		await expect.element(bar(screen)).toBeVisible();
		await expect.element(bar(screen).getByRole('button', { name: 'Zahl', exact: true })).toHaveAttribute('aria-pressed', 'true');

		await weiter(screen).click();
		await expect.element(heading(screen, 'Schlaf wieder ein')).toBeVisible();

		await weiter(screen).click();
		await expect.element(heading(screen, 'Wecke Eli (#5)')).toBeVisible();
	});

	it('Scenario: Group steps name every seat', async () => {
		// 10 players, minions on seats 3 (Cleo) and 4 (Dani)
		const ten = seated(['washerwoman', 'empath', 'poisoner', 'spy', 'chef', 'monk', 'ravenkeeper', 'slayer', 'soldier', 'imp']);
		const { screen } = await mount(play(reveal(ten), next(1)));
		await expect.element(heading(screen, 'Wecke Cleo (#3) und Dani (#4)')).toBeVisible();
	});

	it('Scenario: Suggestion labelled with its caveat', async () => {
		const caveat = 'Gift, Drunk, Spy und Recluse können das ändern.';
		let host = await mount(atEmpath());
		await expect.element(host.screen.getByText('Vorschlag', { exact: true })).toBeVisible();
		await expect.element(host.screen.getByText(caveat, { exact: true })).toBeVisible();
		expect(host.screen.getByText('Diese Person ist der Drunk.', { exact: true }).elements()).toHaveLength(0);

		const drunk = seated(['washerwoman', 'drunk', 'poisoner', 'imp', 'fortune-teller'], { believed: 'empath', redHerring: 0 });
		host = await mount(atEmpath(night1(drunk)));
		await expect.element(heading(host.screen, 'Wecke Bo (#2)')).toBeVisible();
		await expect.element(host.screen.getByText('Vorschlag', { exact: true })).toBeVisible();
		await expect.element(host.screen.getByText(caveat, { exact: true })).toBeVisible();
		await expect.element(host.screen.getByText('Diese Person ist der Drunk.', { exact: true })).toBeVisible();
	});

	it('the wake screen shows each kind of info', async () => {
		// Washerwoman (Alex): the seeded Empath among two others; Fortune Teller (Eli): Demon Dani and red herring Alex
		let host = await mount(play(night1(), next(5)));
		await expect.element(host.screen.getByText(/^Empath: .+ \(#\d\) oder .+ \(#\d\)$/)).toBeVisible();
		host = await mount(play(night1(), next(13)));
		await expect.element(heading(host.screen, 'Wecke Eli (#5)')).toBeVisible();
		await expect.element(host.screen.getByText('Dämon: Dani (#4)', { exact: true })).toBeVisible();
		await expect.element(host.screen.getByText('Red Herring: Alex (#1)', { exact: true })).toBeVisible();
	});

	it('Überspringen and Zurück move between steps', async () => {
		const { screen } = await mount(atEmpath());
		await skip(screen).click();
		await expect.element(heading(screen, 'Wecke Eli (#5)')).toBeVisible();
		await button(screen, 'Zurück').click();
		await expect.element(heading(screen, 'Schlaf wieder ein')).toBeVisible();
		await button(screen, 'Zurück').click();
		await expect.poll(() => all('[data-circle]').length).toBe(1);
	});

	// The circle screen of step k (0-based) of night 1 is screen 1 + 4k + 2.
	const circle = (k: number) => 3 + 4 * k;
	const fifteen = () => reveal(seated(F15));

	it("Scenario: Show texts appear in the circle's centre", async () => {
		const state = play(reveal(seated(F7)), next(circle(0)));
		const { screen } = await mount(state);
		await expect.element(bar(screen)).toBeVisible();
		const icons = () => card(screen).element().querySelectorAll('svg.icon');
		const iconPath = () => card(screen).element().querySelector('svg.icon path')!.getAttribute('d');

		const cases: { item: string; value?: { label: string; option: string }; shows: () => Promise<void> | void }[] = [
			{ item: 'Charakter', value: { label: 'Charakter', option: 'imp' }, shows: async () => {
					expect(icons()).toHaveLength(1);
					expect(iconPath()).toBe(byId.imp.icon);
					await expect.element(card(screen).getByText('Imp', { exact: true })).toBeVisible();
				}
			},
			{ item: 'Das ist der Dämon', shows: () => expect.element(card(screen).getByText('Das ist der Dämon', { exact: true })).toBeVisible() },
			{ item: 'Deine Minions', shows: () => expect.element(card(screen).getByText('Deine Minions', { exact: true })).toBeVisible() },
			{
				item: 'Bluffs',
				shows: async () => {
					for (const id of state.bluffs) await expect.element(card(screen).getByText(byId[id].name, { exact: true })).toBeVisible();
					expect(icons()).toHaveLength(state.bluffs.length);
				}
			},
			{
				item: 'Du bist',
				value: { label: 'Du bist', option: 'imp' },
				shows: async () => {
					await expect.element(card(screen).getByText('Du bist', { exact: true })).toBeVisible();
					expect(iconPath()).toBe(byId.imp.icon);
					await expect.element(card(screen).getByText('Imp', { exact: true })).toBeVisible();
				}
			},
			{ item: 'Zahl', value: { label: 'Zahl', option: '7' }, shows: () => expect.element(card(screen).getByText('7', { exact: true })).toBeVisible() },
			{ item: 'Ja', shows: () => expect.element(card(screen).getByText('Ja', { exact: true })).toBeVisible() },
			{ item: 'Nein', shows: () => expect.element(card(screen).getByText('Nein', { exact: true })).toBeVisible() }
		];
		for (const { item, value, shows } of cases) {
			await chip(screen, item).click();
			if (value) await bar(screen).getByLabelText(value.label, { exact: true }).selectOptions(value.option);
			await bar(screen).getByRole('button', { name: 'Zeigen', exact: true }).click();
			await expect.element(card(screen)).toBeVisible();
			await shows();
			expect(all('dialog[open]')).toHaveLength(0);
			await card(screen).click();
			await expect.element(card(screen)).not.toBeInTheDocument();
		}

		await chip(screen, 'Ja').click();
		await bar(screen).getByRole('button', { name: 'Zeigen', exact: true }).click();
		await expect.element(card(screen)).toBeVisible();
		await userEvent.keyboard('{Escape}');
		await expect.element(card(screen)).not.toBeInTheDocument();
	});

	it('Scenario: Role preselects its cards', async () => {
		const base = fifteen();
		let host!: Awaited<ReturnType<typeof mount>>;
		const pressed = (name: string) => expect.element(chip(host.screen, name)).toHaveAttribute('aria-pressed', 'true');
		const at = async (k: number) => {
			const state = play(base, next(circle(k)));
			host = await mount(state);
			return state;
		};

		let state = await at(3);
		const ww = info(state, state.night!.steps[3]);
		await pressed('Charakter');
		if (ww.kind !== 'pair') throw new Error('washerwoman info');
		await expect.element(bar(host.screen).getByLabelText('Charakter', { exact: true })).toHaveValue(ww.character);

		state = await at(6);
		const chef = info(state, state.night!.steps[6]);
		await pressed('Zahl');
		if (chef.kind !== 'number') throw new Error('chef info');
		await expect.element(bar(host.screen).getByLabelText('Zahl', { exact: true })).toHaveValue(String(chef.n));

		await at(8);
		await pressed('Ja');

		await at(0);
		await pressed('Das ist der Dämon');

		await at(1);
		await pressed('Deine Minions');
		await bar(host.screen).getByRole('button', { name: 'Zeigen', exact: true }).click();
		await card(host.screen).click();
		await pressed('Bluffs');
		expect(bar(host.screen).getByTestId('bluffs').elements()).toHaveLength(0);

		// night 2 of F5: the Imp chooses themself and the Poisoner on seat 3 becomes the Imp
		host = await mount(play(night2(), [...next(5), { type: 'starpass', seat: 2 }, ...next(6)]));
		await pressed('Du bist');
		await expect.element(bar(host.screen).getByLabelText('Du bist', { exact: true })).toHaveValue('imp');

		// F15: the Imp (seat 15) executed on day 1, the Scarlet Woman (seat 14) takes over at the night-2 dusk
		const taken = play(voted(firstDay(reveal(seated(F15))), 14, 0, 8), [{ type: 'endDay' }, ...next(2), { type: 'answer', yes: true }]);
		const { screens, steps, at: woken } = taken.night!;
		const takeover = screens.findIndex((x) => x.screen === 'circle' && steps[x.step].kind === 'scarlet-woman');
		expect(takeover).toBeGreaterThan(woken);
		host = await mount(play(taken, next(takeover - woken)));
		await pressed('Du bist');
		await expect.element(bar(host.screen).getByLabelText('Du bist', { exact: true })).toHaveValue('imp');
	});

	it('Scenario: Bluffs stay hidden until shown', async () => {
		const state = play(fifteen(), next(circle(1)));
		const { screen, game } = await mount(state);
		const inPlay = new Set<string>(F15);
		const names = (ids: string[]) => ids.map((id) => byId[id as keyof typeof byId].name);
		const none = (ids: string[]) => {
			for (const name of names(ids)) expect(document.body.innerText, name).not.toContain(name);
		};

		none(state.bluffs);
		await chip(screen, 'Bluffs').click();
		expect(bar(screen).getByTestId('bluffs').elements()).toHaveLength(0);
		none(state.bluffs);

		await bar(screen).getByRole('button', { name: 'Neu würfeln', exact: true }).click();
		await expect.poll(() => game.state.bluffs).not.toEqual(state.bluffs);
		const rerolled = game.state.bluffs;
		expect(new Set(rerolled).size).toBe(3);
		for (const id of rerolled) {
			expect(inPlay.has(id), id).toBe(false);
			expect(id).not.toBe('drunk');
			expect(byId[id].team === 'townsfolk' || byId[id].team === 'outsider', id).toBe(true);
		}
		none([...state.bluffs, ...rerolled]);

		await bar(screen).getByRole('button', { name: 'Zeigen', exact: true }).click();
		for (const id of rerolled) await expect.element(card(screen).getByText(byId[id].name, { exact: true })).toBeVisible();
		await card(screen).click();
		await expect.element(bar(screen).getByRole('button', { name: 'Neu würfeln', exact: true })).toBeDisabled();
	});

	// The Drunk (seat 2, Bo) believes Empath; seat 1 is the red herring, seat 4 the Demon. Screen 1 is the Poisoner's wake.
	const drunkNight = () =>
		play(night1(seated(['washerwoman', 'drunk', 'poisoner', 'imp', 'fortune-teller'], { believed: 'empath', redHerring: 0 })), next(1));
	const drunkNote = 'Drunk (glaubt: Empath)';

	it('Scenario: Grimoire by keyboard', async () => {
		reduceMotion();
		const { screen } = await mount(drunkNight());
		const grimoire = button(screen, 'Grimoire');
		grimoire.element().focus();
		await userEvent.keyboard('{Space>}');
		await expect.element(screen.getByText(drunkNote, { exact: true })).toBeVisible();
		expect(document.getAnimations().filter((a) => a.playState === 'running')).toHaveLength(0);
		await userEvent.keyboard('{/Space}');
		await expect.element(screen.getByText(drunkNote, { exact: true })).not.toBeInTheDocument();
	});

	it('Scenario: No grimoire by day', async () => {
		const { screen } = await mount(play(firstDay(night1()), []));
		await expect.element(heading(screen, 'Tag 1')).toBeVisible();
		expect(screen.getByRole('button', { name: 'Grimoire', exact: true }).elements()).toHaveLength(0);
		const night = await mount(night1());
		await expect.element(heading(night.screen, 'Alle schlafen ein')).toBeVisible();
		expect(night.screen.getByRole('button', { name: 'Grimoire', exact: true }).elements()).toHaveLength(0);
	});

	// F5, night 2 at the Imp's circle screen (Dani on seat 4): Poisoner screens 1-4, Imp wake 5, card 6, circle 7
	const atImp = () => play(night2(), next(7));

	it('Scenario: Noted target prefills the death step', async () => {
		const { screen, game } = await mount(atImp());
		await expect.element(screen.getByText('Ziel notieren', { exact: true })).toBeVisible();
		await seatOf(screen, 2).click();
		await expect.element(screen.getByText('Ziel: Bo (#2)', { exact: true })).toBeVisible();
		expect(game.state.night!.target).toBe(1);

		for (let i = 0; i < 3; i++) await skip(screen).click();
		await expect.element(heading(screen, 'Wer ist heute Nacht gestorben?')).toBeVisible();
		await expect.poll(() => marked().map((el) => el.dataset.seat)).toEqual(['2']);

		await seatOf(screen, 5).click();
		await expect.poll(() => marked()).toHaveLength(2);
		await seatOf(screen, 5).click();
		await expect.poll(() => marked()).toHaveLength(1);

		await button(screen, 'Niemand').click();
		await expect.poll(() => marked()).toHaveLength(0);
		await seatOf(screen, 3).click();
		await weiter(screen).click();
		await expect.poll(() => game.state.phase.kind).toBe('dawn');
		expect(game.state.night!.deaths).toEqual([2]);
		expect(game.state.seats[2].alive).toBe(false);
	});

	it('Scenario: Imp wählt sich selbst wakes the new Imp', async () => {
		const { screen, game } = await mount(atImp());
		await button(screen, 'Imp wählt sich selbst').click();
		await expect.element(dialog(screen).getByRole('button', { name: 'Cleo (#3)', exact: true })).toBeVisible();
		expect(dialog(screen).getByRole('button').elements()).toHaveLength(2);
		await dialog(screen).getByRole('button', { name: 'Cleo (#3)', exact: true }).click();
		await expect.element(dialog(screen)).not.toBeInTheDocument();
		expect(game.state.demon).toBe(2);
		expect(game.state.night!.starpass).toBe(2);

		await weiter(screen).click();
		await expect.element(heading(screen, 'Schlaf wieder ein')).toBeVisible();
		await weiter(screen).click();
		await expect.element(heading(screen, 'Wecke Cleo (#3)')).toBeVisible();
		await expect.element(screen.getByText('Du bist: Imp', { exact: true })).toBeVisible();
		await weiter(screen).click();
		await weiter(screen).click();
		await expect.element(chip(screen, 'Du bist')).toHaveAttribute('aria-pressed', 'true');
		await expect.element(bar(screen).getByLabelText('Du bist', { exact: true })).toHaveValue('imp');
	});

	it('Imp wählt sich selbst without a living Minion lets the Imp die', async () => {
		const lonely = dead(firstDay(reveal(seated(F5))), 2);
		const { screen, game } = await mount(play(lonely, [{ type: 'endDay' }, { type: 'next' }, ...next(3)]));
		await button(screen, 'Imp wählt sich selbst').click();
		await expect.element(dialog(screen).getByText('Kein Minion lebt', { exact: false })).toBeVisible();
		await dialog(screen).getByRole('button', { name: 'Der Imp stirbt', exact: true }).click();
		expect(game.state.night!.target).toBe(3);
	});

	it('Scenario: Dead seats cannot be selected', async () => {
		const day = dead(firstDay(reveal(seated(F7))), 5);
		const { screen, game } = await mount(play(day, [{ type: 'endDay' }, { type: 'next' }, ...next(13)]));
		await expect.element(heading(screen, 'Wer ist heute Nacht gestorben?')).toBeVisible();
		await expect.element(seatOf(screen, 6)).toHaveAttribute('aria-disabled', 'true');
		await expect.element(screen.getByText('bereits tot', { exact: true })).toBeVisible();
		await seatOf(screen, 6).click({ force: true });
		expect(marked()).toHaveLength(0);
		await weiter(screen).click();
		await expect.poll(() => game.state.night!.deaths).toEqual([]);
		expect(game.state.phase.kind).toBe('dawn');
	});
});
