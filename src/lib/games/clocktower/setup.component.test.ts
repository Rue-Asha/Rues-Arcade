import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { byId, characters } from './characters.ts';
import { clocktower } from './engine.ts';
import { F5, seated } from './fixtures.ts';
import { all, fakeClock, type Host, locate, mount, seatOf, viewport } from './host.ts';
import { play } from './scenes.ts';
import { required } from './setup.ts';
import type { CharacterId, ClocktowerAction, ClocktowerState } from './types.ts';

const NAMES = ['Alex', 'Bo', 'Cleo', 'Dani', 'Eli', 'Fey', 'Gus', 'Hana', 'Ida', 'Jo', 'Kai', 'Lu', 'Mo', 'Nia', 'Ole'];

const board = (n: number, seed = 1): ClocktowerState =>
	clocktower.init({ players: NAMES.slice(0, n).map((name) => ({ id: name.toLowerCase(), name })), config: {}, content: [], seed });

const button = (screen: Host, name: string) => screen.getByRole('button', { name, exact: true });
const heading = (screen: Host, name: string) => screen.getByRole('heading', { name });
const weiter = (screen: Host) => button(screen, 'Weiter');
const character = (id: CharacterId) => locate(`[data-character="${id}"]`);
const count = (screen: Host, team: string) => screen.getByTestId(`count-${team}`);
const counters = () => ['townsfolk', 'outsider', 'minion', 'demon'].map((team) => (document.querySelector(`[data-testid="count-${team}"]`) as HTMLElement).innerText);
const held = (state: ClocktowerState) => state.seats.map((s) => s.character);
const dialog = (screen: Host) => screen.getByRole('dialog');

describe('setup board', () => {
	it('Scenario: Swap seats by keyboard', async () => {
		const { screen, game } = await mount(board(7));
		seatOf(screen, 3).element().focus();
		await userEvent.keyboard('{Enter}');
		seatOf(screen, 6).element().focus();
		await userEvent.keyboard('{Enter}');

		expect(game.state.seats.map((s) => s.player.name)).toEqual(['Alex', 'Bo', 'Fey', 'Dani', 'Eli', 'Cleo', 'Gus']);
	});

	it('Scenario: Counters follow the setup table', async () => {
		const { screen } = await mount(board(7));
		expect(all('[data-character]')).toHaveLength(22);
		for (const [name, n] of [
			['Townsfolk', '0 / 5'],
			['Outsider', '0 / 0'],
			['Minions', '0 / 1'],
			['Dämon', '0 / 1']
		])
			await expect.element(heading(screen, `${name} ${n}`)).toBeVisible();
		for (const team of ['townsfolk', 'outsider', 'minion', 'demon'])
			await expect.element(locate(`[data-team="${team}"] [data-character]`)).toBeVisible();
		expect(counters()).toEqual(['0 / 5', '0 / 0', '0 / 1', '0 / 1']);
	});

	it('Scenario: Baron changes the requirement live', async () => {
		const { screen, game } = await mount(board(8));
		expect(counters()).toEqual(['0 / 5', '0 / 1', '0 / 1', '0 / 1']);

		await seatOf(screen, 1).click();
		await character('baron').click();
		await expect.poll(counters).toEqual(['0 / 3', '0 / 3', '1 / 1', '0 / 1']);
		expect(held(game.state)[0]).toBe('baron');

		// the Baron is removed by tapping it again while its seat is selected
		await seatOf(screen, 1).click();
		await character('baron').click();
		await expect.poll(counters).toEqual(['0 / 5', '0 / 1', '0 / 1', '0 / 1']);
		expect(held(game.state)[0]).toBeNull();
	});

	it('Scenario: Over-assigned team shown as an error', async () => {
		const { screen } = await mount(board(5));
		await seatOf(screen, 1).click();
		await character('poisoner').click();
		await seatOf(screen, 2).click();
		await character('spy').click();

		await expect.element(count(screen, 'minion')).toHaveTextContent('2 / 1');
		await expect.element(locate('[data-team="minion"]').getByText('zu viele', { exact: true })).toBeVisible();
		expect(locate('[data-team="townsfolk"]').getByText('zu viele', { exact: true }).elements()).toHaveLength(0);
		await expect.element(weiter(screen)).toBeDisabled();
	});

	it('Scenario: Assign by seat or by character first', async () => {
		const { screen, game } = await mount(board(7));
		await seatOf(screen, 1).click();
		await character('chef').click();
		await character('imp').click();
		await seatOf(screen, 3).click();

		const seats = held(game.state);
		expect(seats[0]).toBe('chef');
		expect(seats[2]).toBe('imp');
		expect(seats.filter((c) => c !== null)).toHaveLength(2);
		await expect.poll(() => counters()[0]).toBe('1 / 5');
		expect(counters()[3]).toBe('1 / 1');
	});

	it('Scenario: Each character at most once', async () => {
		const { screen, game } = await mount(board(7));
		await seatOf(screen, 2).click();
		await character('empath').click();
		await seatOf(screen, 4).click();

		await expect.element(character('empath')).toBeDisabled();
		await expect.element(character('empath')).toMatchTextContent('Platz 2');
		expect(held(game.state)[3]).toBeNull();
	});

	it('Scenario: Impossible manual choice is flagged', async () => {
		const { screen, game } = await mount(board(5));
		await seatOf(screen, 1).click();
		await character('poisoner').click();
		await seatOf(screen, 2).click();
		await character('spy').click();
		await button(screen, 'Zufällig').click();

		await expect.element(screen.getByRole('alert')).toHaveTextContent('Diese Verteilung geht nicht auf: zu viele Minions.');
		expect(held(game.state).filter((c) => c !== null)).toEqual(['poisoner', 'spy']);
	});

	it('Scenario: Zufällig keeps choices and Alles neu starts over', async () => {
		const { screen, game } = await mount(board(10));
		await seatOf(screen, 3).click();
		await character('empath').click();
		await button(screen, 'Zufällig').click();

		const seats = held(game.state);
		expect(seats[2]).toBe('empath');
		expect(seats.every((c) => c !== null)).toBe(true);
		const want = required(10, seats.includes('baron'));
		await expect
			.poll(counters)
			.toEqual([`${want.townsfolk} / ${want.townsfolk}`, `${want.outsider} / ${want.outsider}`, `${want.minion} / ${want.minion}`, '1 / 1']);
		expect(screen.getByRole('alert').elements()).toHaveLength(0);

		await button(screen, 'Alles neu').click();
		const again = held(game.state);
		expect(again.every((c) => c !== null)).toBe(true);
		expect(again).not.toEqual(seats);
	});

	const assign = (...ids: (CharacterId | null)[]): ClocktowerAction[] =>
		ids.flatMap((character, seat): ClocktowerAction[] => (character === null ? [] : [{ type: 'assign', seat, character }]));

	const FIVE: (CharacterId | null)[] = ['washerwoman', 'chef', 'empath', 'poisoner', 'imp'];

	it('Scenario: Drunk and red herring on the board', async () => {
		const { screen, game } = await mount(board(7));
		await seatOf(screen, 1).click();
		await character('drunk').click();
		await seatOf(screen, 2).click();
		await character('fortune-teller').click();
		await seatOf(screen, 3).click();
		await character('imp').click();
		await seatOf(screen, 4).click();
		await character('chef').click();

		const glaubt = screen.getByLabelText('Drunk glaubt', { exact: false });
		const herring = screen.getByLabelText('Red Herring', { exact: false });
		await expect.element(glaubt).toBeVisible();
		await expect.element(herring).toBeVisible();
		const texts = (select: Element, css: string) => [...select.querySelectorAll(css)].map((o) => o.textContent!.trim());
		const believable = texts(glaubt.element(), 'option:not([disabled])');
		const free = characters.filter((c) => c.team === 'townsfolk' && c.id !== 'chef' && c.id !== 'fortune-teller').map((c) => c.name);
		expect(free).toHaveLength(11);
		expect([...believable].sort()).toEqual([...free].sort());
		const options = texts(herring.element(), 'option').join('|');
		expect(options).toContain('Platz 2');
		expect(options).toContain('Platz 4');
		expect(options).not.toContain('Platz 3');

		await button(screen, 'Zufällig').click();
		const done = game.state;
		expect(done.seats.every((s) => s.character !== null)).toBe(true);
		expect(done.seats[0].believed).not.toBeNull();
		expect(done.redHerring).not.toBeNull();
		await expect.element(glaubt).not.toHaveValue('');
		await expect.element(herring).not.toHaveValue('');
	});

	it('Scenario: Weiter needs a complete valid distribution', async () => {
		const six = play(board(6), assign('drunk', 'washerwoman', 'chef', 'empath', 'poisoner', null));
		const { screen } = await mount(six);
		await expect.element(weiter(screen)).toBeDisabled();

		await seatOf(screen, 6).click();
		await character('imp').click();
		await expect.element(weiter(screen)).toBeDisabled();

		const glaubt = screen.getByLabelText('Drunk glaubt', { exact: false });
		await expect.element(glaubt).toBeVisible();
		await glaubt.selectOptions('monk');
		await expect.element(weiter(screen)).toBeEnabled();
	});

	const show = (screen: Host) => button(screen, 'Rolle zeigen');

	it('Scenario: Confirm before the reveal', async () => {
		const { screen, game } = await mount(play(board(5), assign(...FIVE)));
		const before = game.state;

		await weiter(screen).click();
		await expect.element(dialog(screen).getByRole('heading', { name: 'Rollen sind verteilt und notiert?' })).toBeVisible();
		await dialog(screen).getByRole('button', { name: 'Zurück', exact: true }).click();
		await expect.element(dialog(screen)).not.toBeInTheDocument();
		expect(game.state).toEqual(before);
		await expect.element(heading(screen, 'Sitzordnung')).toBeVisible();

		await weiter(screen).click();
		await dialog(screen).getByRole('button', { name: 'Ja, weiter', exact: true }).click();
		await expect.element(screen.getByRole('heading', { name: 'Alex', exact: true })).toBeVisible();
		await expect.element(screen.getByText('Platz 1', { exact: true })).toBeVisible();
		await expect.element(show(screen)).toBeVisible();
		expect(screen.getByRole('heading', { name: 'Sitzordnung' }).elements()).toHaveLength(0);
		const after = game.state;
		expect(after.locked).toBe(true);
		expect(after.phase).toEqual({ kind: 'reveal', seat: 0, shown: false });
		expect(after.seats.map((s) => s.player.name)).toEqual(before.seats.map((s) => s.player.name));
	});

	it('Scenario: Setup board shows the character sheet', async () => {
		await viewport(1280, 800);
		const { screen } = await mount(board(7));
		const sheet = screen.getByTestId('sheet');
		expect(sheet.elements()).toHaveLength(1);
		const el = sheet.element();
		const items = [...el.querySelectorAll('li')].map((li) => [li.querySelector('.name')?.textContent?.trim(), li.querySelector('.ability')?.textContent?.trim()]);
		const sheetOrder = (['townsfolk', 'outsider', 'minion', 'demon'] as const).flatMap((team) => characters.filter((c) => c.team === team));
		expect(sheetOrder).toHaveLength(22);
		expect(items).toEqual(sheetOrder.map((c) => [c.name, c.ability]));
		expect(el.textContent).toContain('So gewinnt ihr');
		await expect.element(sheet.getByText('So gewinnt ihr', { exact: true })).toBeVisible();
	});
});

const TEAM = { townsfolk: 'Dorfbewohner', outsider: 'Außenseiter', minion: 'Scherge', demon: 'Dämon' };
const HINT = 'Nur diese Person schaut auf das Gerät.';

// the name screen's visible texts (as written, not as CSS cases them), and any of the 22 character names in the page
function nameScreen() {
	const lines: string[] = [];
	const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		const line = node.textContent!.trim();
		if (line && node.parentElement!.checkVisibility()) lines.push(line);
	}
	const all = document.body.textContent ?? '';
	return { lines, names: characters.map((c) => c.name).filter((name) => all.includes(name)) };
}

describe('role reveal', () => {
	const show = (screen: Host) => button(screen, 'Rolle zeigen');
	const hide = (screen: Host) => button(screen, 'Verbergen & weitergeben');

	it('Scenario: Reveal walks seat by seat', async () => {
		const state = seated(F5);
		const { screen, game } = await mount(state);
		for (const [i, s] of state.seats.entries()) {
			const c = byId[s.character!];
			await expect.element(screen.getByRole('heading', { name: s.player.name, exact: true })).toBeVisible();
			await expect.element(screen.getByText(`Platz ${i + 1}`, { exact: true })).toBeVisible();
			await expect.element(show(screen)).toBeVisible();
			expect(nameScreen()).toEqual({ lines: [`Platz ${i + 1}`, s.player.name, HINT, 'Rolle zeigen'], names: [] });

			await show(screen).click();
			const card = screen.getByTestId('role-card');
			await expect.element(card.getByRole('heading', { name: c.name, exact: true })).toBeVisible();
			await expect.element(card.getByText(TEAM[c.team], { exact: true })).toBeVisible();
			await expect.element(card.getByText(c.de, { exact: true })).toBeVisible();
			await expect.element(card.getByText(c.ability, { exact: true })).toBeVisible();
			expect(card.element().querySelectorAll('svg path')).toHaveLength(1);
			await hide(screen).click();
		}
		await expect.poll(() => game.state.phase.kind).toBe('night');
		await expect.element(screen.getByRole('heading', { name: 'Alle schlafen ein', exact: true })).toBeVisible();
	});

	it('Scenario: Drunk sees the believed Townsfolk', async () => {
		const { screen } = await mount(seated(['drunk', 'washerwoman', 'chef', 'poisoner', 'imp'], { believed: 'empath' }));
		await show(screen).click();
		const card = screen.getByTestId('role-card');
		const empath = byId.empath;
		await expect.element(card.getByRole('heading', { name: 'Empath', exact: true })).toBeVisible();
		await expect.element(card.getByText(TEAM.townsfolk, { exact: true })).toBeVisible();
		await expect.element(card.getByText(empath.de, { exact: true })).toBeVisible();
		await expect.element(card.getByText(empath.ability, { exact: true })).toBeVisible();
		expect(document.body.textContent).not.toContain('Drunk');
	});

	it('Scenario: Card stays until hidden', async () => {
		const run = fakeClock();
		const { screen } = await mount(seated(F5));
		await show(screen).click();
		await expect.element(screen.getByTestId('role-card')).toBeVisible();
		await run(5 * 60_000);
		await expect.element(screen.getByTestId('role-card')).toBeVisible();
		await expect.element(hide(screen)).toBeVisible();
	});

	it('Scenario: Hidden card leaves nothing readable', async () => {
		const state = seated(F5);
		const { screen } = await mount(state);
		await show(screen).click();
		await hide(screen).click();
		await expect.element(screen.getByRole('heading', { name: 'Bo', exact: true })).toBeVisible();
		const c = byId[state.seats[0].character!];
		const text = document.body.textContent ?? '';
		for (const word of [c.name, TEAM[c.team], c.de, c.ability]) expect(text).not.toContain(word);
		expect(nameScreen()).toEqual({ lines: ['Platz 2', 'Bo', HINT, 'Rolle zeigen'], names: [] });
		expect(screen.getByTestId('role-card').elements()).toHaveLength(0);
	});
});
