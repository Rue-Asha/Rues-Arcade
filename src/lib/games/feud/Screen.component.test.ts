import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { board } from '#lib/content/survey.ts';
import type { Survey } from '#lib/content/types.ts';
import { render } from '#lib/testing/component.ts';
import { feud, type FeudAction, type FeudState, type FeudTeam } from './engine.ts';
import Screen from './Screen.svelte';

const survey = (id: number, question: string, answers: [string, number][]): Survey => ({
	id,
	question,
	answers: answers.map(([text, points]) => ({ text, points }))
});

const PARTY = survey(1, 'Nenne etwas, das auf Partys immer ausgeht', [
	['Getränke', 45],
	['Chips', 20],
	['Kuchen', 12],
	['Musik', 10],
	['Eis', 8],
	['Stühle', 5]
]);
const GHOST = survey(2, 'Was würdest du tun, wenn du einen Geist siehst?', [
	['Schreien', 50],
	['Weglaufen', 25],
	['Winken', 15],
	['Fotografieren', 10]
]);
const TIEBREAK = survey(99, 'Nenne ein Haustier', [
	['Hund', 50],
	['Katze', 30],
	['Fisch', 20]
]);

// player ids that no roster knows show as themselves, so the names read as typed
const teams: [FeudTeam, FeudTeam] = [
	{ name: 'Team A', players: ['Alex', 'Cleo'] },
	{ name: 'Team B', players: ['Bo', 'Dani'] }
];

const start = (surveys = [PARTY, GHOST]) =>
	feud.init({ players: [], content: [], seed: 1, config: { teams, surveys, tiebreak: TIEBREAK, saved: [] } });
const step = (s: FeudState, ...actions: FeudAction[]) => actions.reduce((acc, a) => feud.reduce(acc, a), s);

// the question is uncovered and a team has buzzed: Team A answers first in round 1, Team B in round 2
const open = (s: FeudState, team = 0) => step(s, { type: 'ask' }, { type: 'buzz', team });
// the buzzing team's first face-off answer is #1, so that team chooses at once and plays
const onBoard = (s: FeudState, team = 0) => step(open(s, team), { type: 'answer', tile: 0 }, { type: 'play' });
const clear = (s: FeudState, survey: Survey) =>
	step(s, ...board(survey).flatMap((_, i): FeudAction[] => (i === 0 ? [] : [{ type: 'reveal', tile: i }])));

// Mounts the screen the way the play route does: a dispatch reduces the state, and every phase gets a screen of its own.
function show(initial: FeudState) {
	const run = { state: initial, actions: [] as FeudAction[] };
	let current = render(Screen, { state: initial, dispatch });
	function dispatch(action: { type: string }) {
		run.actions.push(action as FeudAction);
		const next = feud.reduce(run.state, action as FeudAction);
		const turned = next.phase !== run.state.phase;
		run.state = next;
		current = current.then(async (mounted) => {
			if (turned) {
				await mounted.unmount();
				return render(Screen, { state: next, dispatch });
			}
			await mounted.rerender({ state: next });
			return mounted;
		});
	}
	return Object.assign(run, { ready: () => current });
}

const button = (name: string) => page.getByRole('button', { name, exact: true });
const tile = (i: number) => page.getByRole('list', { name: 'Tafel' }).getByRole('listitem').nth(i);
const tiles = () => page.getByRole('list', { name: 'Tafel' }).getByRole('button');
const pick = (rank: number, verb = 'aufdecken') => button(`Antwort ${rank} ${verb}`);
const rail = () => page.getByRole('complementary');
const versus = () => rail().getByRole('region', { name: 'Spielstand' });
const pods = (n: number) => page.getByRole('img', { name: `${n} von 3 Fehlern` });
const duel = () => page.getByRole('region', { name: 'Duell' });
const says = (name: string, status: string) => expect.element(duel()).toMatchTextContent(new RegExp(`${name}\\s*${status}`));

async function peekHeld() {
	button('Umfrage ansehen').element().focus();
	await userEvent.keyboard('{Space>}');
}

// motion is not under test: the count-up and the pulses run through at once
beforeEach(() => {
	const asked = window.matchMedia.bind(window);
	vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
		query.includes('prefers-reduced-motion') ? ({ matches: true, media: query } as MediaQueryList) : asked(query)
	);
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe('Feud screen: face-off', () => {
	it('Scenario: Feud face-off screen names both players', async () => {
		show(open(start()));

		await expect.element(page.getByRole('heading', { name: PARTY.question, exact: true })).toBeVisible();
		await expect.element(page.getByText('Alex', { exact: true })).toBeVisible();
		await expect.element(page.getByText('Bo', { exact: true })).toBeVisible();
		for (const [i] of board(PARTY).entries()) {
			await expect.element(tile(i)).toHaveAttribute('data-state', 'hidden');
			await expect.element(tile(i)).toMatchTextContent(String(i + 1));
		}
		await expect.element(button('Nicht auf der Tafel')).toBeVisible();
	});

	it('Scenario: Feud question covered at round start', async () => {
		show(start());

		await expect.element(button('Frage aufdecken')).toBeVisible();
		await expect.element(page.getByTestId('covered')).toBeVisible();
		await expect.element(page.getByText(PARTY.question, { exact: true })).not.toBeInTheDocument();
		expect(tiles().elements()).toHaveLength(board(PARTY).length);
		for (const t of tiles().elements()) await expect.element(t).toBeDisabled();
		await expect.element(button('Nicht auf der Tafel')).toBeDisabled();
		await expect.element(button('Team A')).toBeDisabled();
		await expect.element(button('Team B')).toBeDisabled();
	});

	it('Scenario: Feud reveal shows the question', async () => {
		show(start());

		await button('Frage aufdecken').click();
		await expect.element(page.getByRole('heading', { name: PARTY.question, exact: true })).toBeVisible();
		await expect.element(page.getByTestId('reveal').getByRole('heading', { name: PARTY.question, exact: true })).toBeVisible();
		await expect.element(page.getByTestId('covered')).not.toBeInTheDocument();
		await expect.element(button('Frage aufdecken')).not.toBeInTheDocument();
		await expect.element(button('Team A')).toBeEnabled();
		await expect.element(button('Team B')).toBeEnabled();

		await button('Team A').click();
		await expect.element(page.getByRole('heading', { name: PARTY.question, exact: true })).toBeVisible();
		await button('Nicht auf der Tafel').click();
		await says('Alex', 'Daneben');
		await expect.element(page.getByRole('heading', { name: PARTY.question, exact: true })).toBeVisible();
	});

	it('Scenario: Feud team choice shows both teams', async () => {
		show(start());
		await button('Frage aufdecken').click();
		await expect.element(button('Team A')).toBeVisible();
		await expect.element(button('Team B')).toBeVisible();
		expect(page.getByRole('group', { name: 'Buzzer', exact: true }).getByRole('button').elements()).toHaveLength(2);

		await button('Team B').click();

		await says('Bo', 'ist dran');
		await says('Alex', 'wartet');
		for (const t of tiles().elements()) await expect.element(t).toBeEnabled();
		await expect.element(button('Nicht auf der Tafel')).toBeEnabled();
	});

	it('Scenario: Feud undo disabled with nothing to undo', async () => {
		show(start());

		await expect.element(button('Frage aufdecken')).toBeVisible();
		await expect.element(button('Rückgängig')).toBeDisabled();
		await button('Frage aufdecken').click();
		await expect.element(button('Rückgängig')).toBeEnabled();
	});
});

describe('Feud screen: board', () => {
	it('Scenario: Feud versus header shows both teams', async () => {
		show(onBoard(start()));

		await expect.element(versus()).toBeVisible();
		expect(rail().getByRole('region', { name: 'Spielstand' }).elements()).toHaveLength(1);
		await expect.element(versus().getByText('Team A', { exact: true })).toBeVisible();
		await expect.element(versus().getByText('Team B', { exact: true })).toBeVisible();
		await expect.element(versus().getByTestId('score-0')).toHaveTextContent('0');
		await expect.element(versus().getByTestId('score-1')).toHaveTextContent('0');
	});

	it('Scenario: Feud strikes fill the pods', async () => {
		const run = show(onBoard(start()));
		await expect.element(pods(0)).toBeVisible();

		await button('Fehler').click();
		await button('Fehler').click();

		await expect.element(pods(2)).toBeVisible();
		expect(pods(2).element().querySelectorAll('svg:not(.off)')).toHaveLength(2);
		expect(run.state.strikes).toBe(2);
	});

	it('Scenario: Feud undo fixes a mistap', async () => {
		show(onBoard(start()));
		const tiles = board(PARTY);
		await expect.element(page.getByTestId('pot')).toHaveTextContent(String(tiles[0].points));

		await pick(4).click();
		await expect.element(tile(3)).toHaveAttribute('data-state', 'revealed');
		await expect.element(page.getByTestId('pot')).toHaveTextContent(String(tiles[0].points + tiles[3].points));
		await button('Rückgängig').click();

		await expect.element(tile(3)).toHaveAttribute('data-state', 'hidden');
		await expect.element(page.getByTestId('pot')).toHaveTextContent(String(tiles[0].points));
	});

	it('Scenario: Feud peek shows the survey while held', async () => {
		show(onBoard(start()));
		const peek = page.getByTestId('peek');
		await expect.element(peek).not.toBeInTheDocument();

		await peekHeld();
		await expect.element(peek.getByRole('heading', { name: PARTY.question, exact: true })).toBeVisible();
		for (const [i, t] of board(PARTY).entries())
			await expect.element(peek.getByRole('listitem').nth(i)).toMatchTextContent(new RegExp(`${t.text}\\s*${t.points}`));
		await userEvent.keyboard('{/Space}');

		await expect.element(peek).not.toBeInTheDocument();
	});

	it('Scenario: Feud peek works before the reveal', async () => {
		show(start());
		const peek = page.getByTestId('peek');

		await peekHeld();
		await expect.element(peek.getByRole('heading', { name: PARTY.question, exact: true })).toBeVisible();
		for (const [i, t] of board(PARTY).entries())
			await expect.element(peek.getByRole('listitem').nth(i)).toMatchTextContent(new RegExp(`${t.text}\\s*${t.points}`));
		await userEvent.keyboard('{/Space}');

		await expect.element(peek).not.toBeInTheDocument();
		await expect.element(page.getByText(PARTY.question, { exact: true })).not.toBeInTheDocument();
		await expect.element(button('Frage aufdecken')).toBeVisible();
	});

	it('Scenario: Feud peek does not block a tile flip', async () => {
		show(onBoard(start()));
		const second = board(PARTY)[1];

		await peekHeld();
		// the peek floats over the tiles, so the tap goes straight to the tile's button
		(pick(2).element() as HTMLElement).click();
		await expect.element(page.getByTestId('peek')).toBeVisible();
		await userEvent.keyboard('{/Space}');

		await expect.element(tile(1)).toMatchTextContent(second.text);
		await expect.element(tile(1)).toMatchTextContent(String(second.points));
	});
});

describe('Feud screen: motion', () => {
	it('A strike and a second tile are accepted while a tile flips', async () => {
		vi.restoreAllMocks();
		show(onBoard(start()));
		const flips = () => tile(1).element().getAnimations({ subtree: true }).filter((a) => a.playState !== 'finished');
		const flipping = () => flips().length;

		const live = (l: ReturnType<typeof button>) => {
			expect(flipping()).toBeGreaterThan(0);
			expect((l.element() as HTMLButtonElement).disabled).toBe(false);
		};

		await pick(2).click();
		await expect.poll(() => flipping()).toBeGreaterThan(0);
		// hold the flip mid-way so a slow runner cannot finish it before the next actions
		for (const a of flips()) a.pause();
		live(button('Fehler'));
		await button('Fehler').click();
		expect(pods(1).element()).toBeTruthy();
		live(pick(3));
		await pick(3).click();
		expect(tile(2).element().getAttribute('data-state')).toBe('revealed');

		await expect.element(pods(1)).toBeVisible();
		await expect.element(tile(2)).toHaveAttribute('data-state', 'revealed');
		await expect.element(tile(1)).toHaveAttribute('data-state', 'revealed');
	});
});

describe('Feud screen: rounds', () => {
	it('Scenario: Feud double round marked before it starts', async () => {
		const first = show(open(start()));
		await expect.element(page.getByRole('heading', { name: PARTY.question, exact: true })).toBeVisible();
		await expect.element(page.getByText('Doppelte Punkte', { exact: true })).not.toBeInTheDocument();
		await (await first.ready()).unmount();

		show(open(step(clear(onBoard(start()), PARTY), { type: 'next' }), 1));

		await expect.element(page.getByRole('heading', { name: GHOST.question, exact: true })).toBeVisible();
		await expect.element(page.getByText('Doppelte Punkte', { exact: true })).toBeVisible();
	});

	it('Scenario: Feud result shows the remaining answers muted', async () => {
		show(onBoard(start()));
		const tiles = board(PARTY);

		for (const rank of [2, 3, 4]) await pick(rank).click();
		for (let i = 0; i < 3; i++) await button('Fehler').click();
		await expect.element(page.getByRole('heading', { name: 'Team B', exact: true })).toBeVisible();
		await button('Weiter').click();
		await button('Nicht auf der Tafel').click();

		for (const i of [4, 5]) {
			await expect.element(tile(i)).toHaveAttribute('data-state', 'muted');
			await expect.element(tile(i)).toHaveTextContent(tiles[i].text);
		}
		await expect.element(versus().getByTestId('score-0')).toHaveTextContent(String(tiles.slice(0, 4).reduce((sum, a) => sum + a.points, 0)));
		await expect.element(versus().getByTestId('score-1')).toHaveTextContent('0');
		await expect.element(button('Nächste Runde')).toBeVisible();
	});
});
