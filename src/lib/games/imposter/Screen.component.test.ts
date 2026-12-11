import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { ContentItem, PairPlayed } from '#lib/content/types.ts';
import { render } from '#lib/testing/component.ts';
import { playerId } from '#lib/players.ts';
import { imposter, type ImposterAction, type ImposterState } from './engine.ts';
import Screen from './Screen.svelte';

const CREW = 'Was isst du am liebsten zum Frühstück?';
const IMPOSTER = 'Was isst du am liebsten zu Mittag?';
const NOBODY = 'Noch niemand aus dieser Runde.';
const PAIR: ContentItem = { id: 1, a: CREW, b: IMPOSTER };
const TRIP: ContentItem = { id: 2, a: 'Wohin reist du am liebsten?', b: 'Wohin ziehst du am liebsten?' };

// the history of a deal is cached by the deal's seed state, so every test deals with a seed of its own
let seeds = 0;
const deal = (names: string[], pool: ContentItem[] = [PAIR], ids = names.map((_, i) => `p${i + 1}`)): ImposterState =>
	imposter.init({
		players: names.map((name, i) => ({ id: ids[i], name })),
		content: pool,
		seed: ++seeds * 7919,
		config: {}
	});

// Mounts the screen the way the play route does: a dispatch reduces the state, and every phase gets a screen of its own.
function show(initial: ImposterState) {
	const run = { state: initial };
	let current = render(Screen, { state: initial, dispatch });
	function dispatch(action: { type: string }) {
		const next = imposter.reduce(run.state, action as ImposterAction);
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
	return run;
}

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

// the history request goes to the app's database in e2e; here it is answered from memory
function serve(played: PairPlayed[] = []) {
	const fetched = vi.fn(async (_url: RequestInfo | URL) => json(played));
	vi.stubGlobal('fetch', fetched);
	return fetched;
}

const button = (name: string) => page.getByRole('button', { name, exact: true });
const control = () => button('Wer kennt die Frage?');
const holder = () => button('Gedrückt halten');
const handover = (name: string) => page.getByText(`Gib das Handy an ${name}`);
const question = () => page.getByTestId('question');
const known = () => page.getByTestId('known');

async function hold(target: ReturnType<typeof button>) {
	target.element().focus();
	await userEvent.keyboard('{Space>}');
}

async function view(name: string) {
	await expect.element(handover(name)).toBeVisible();
	await button(`${name} ist bereit`).click();
	await expect.element(holder()).toBeVisible();
	await hold(holder());
	await expect.element(question()).toBeVisible();
	await userEvent.keyboard('{/Space}');
}

// Alex, Bo and Cleo are saved players, so what the server knows about them can reach the control
const saved = ['Alex', 'Bo', 'Cleo'];
const ids = [1, 2, 3].map(playerId);

async function names() {
	await hold(control());
	await expect.element(known()).toBeVisible();
	const list = known().getByRole('listitem').elements().map((el) => el.textContent!.trim());
	if (!list.length) await expect.element(known().getByText(NOBODY, { exact: true })).toBeVisible();
	await userEvent.keyboard('{/Space}');
	await expect.element(known()).not.toBeInTheDocument();
	return list;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('Imposter screen', () => {
	it('Scenario: Hand-over between players', async () => {
		serve();
		show(deal(['Alex', 'Bo', 'Cleo', 'Dani']));

		await expect.element(handover('Alex')).toBeVisible();
		await expect.element(holder()).not.toBeInTheDocument();
		await view('Alex');

		await expect.element(handover('Bo')).toBeVisible();
		await expect.element(holder()).not.toBeInTheDocument();
		await expect.element(question()).not.toBeInTheDocument();
	});

	it('skip asks first, then restarts the reveal at the first player', async () => {
		serve();
		show(deal(['Alex', 'Bo', 'Cleo', 'Dani'], [PAIR, TRIP]));
		await view('Alex');
		await expect.element(handover('Bo')).toBeVisible();

		await button('Überspringen').click();
		const dialog = page.getByRole('dialog');
		await dialog.getByRole('button', { name: 'Abbrechen' }).click();
		await expect.element(dialog).not.toBeInTheDocument();
		await expect.element(handover('Bo')).toBeVisible();

		await button('Überspringen').click();
		await dialog.getByRole('button', { name: 'Überspringen' }).click();
		await expect.element(handover('Alex')).toBeVisible();
	});
});

describe('Imposter control', () => {
	it('Scenario: Imposter hold shows who of the round knows the prompt', async () => {
		serve([{ pairId: PAIR.id, playerIds: [1, 4] }]);
		show(deal(['Alex', 'Bo', 'Cleo'], [PAIR], [ids[0], ids[1], 'p1']));

		await expect.element(control()).toBeVisible();
		await hold(control());
		await expect.element(known().getByRole('list', { name: 'Kennen die Frage', exact: true })).toBeVisible();
		expect(known().getByRole('listitem').elements().map((el) => el.textContent!.trim())).toEqual(['Alex']);
		await userEvent.keyboard('{/Space}');
		await expect.element(known()).not.toBeInTheDocument();
	});

	it('Scenario: Imposter hold with nobody of the round on the list', async () => {
		serve([{ pairId: PAIR.id, playerIds: [4] }]);
		show(deal(saved, [PAIR], ids));

		await expect.element(control()).toBeVisible();
		await hold(control());
		await expect.element(known().getByText(NOBODY, { exact: true })).toBeVisible();
		expect(known().getByRole('listitem').elements()).toHaveLength(0);
		await userEvent.keyboard('{/Space}');
	});

	it('Scenario: Imposter control only until the crew reveal', async () => {
		serve();
		show(deal(saved, [PAIR], ids));
		for (const name of saved) {
			await expect.element(control()).toBeVisible();
			await button(`${name} ist bereit`).click();
			await expect.element(holder()).toBeVisible();
			await expect.element(control()).toBeVisible();
			await hold(holder());
			await expect.element(question()).toBeVisible();
			await userEvent.keyboard('{/Space}');
		}
		await expect.element(button('Crew-Frage aufdecken')).toBeVisible();
		await expect.element(control()).toBeVisible();

		await button('Crew-Frage aufdecken').click();
		await expect.element(page.getByText(CREW, { exact: true }).first()).toBeVisible();
		await expect.element(control()).not.toBeInTheDocument();
		await button('Weiter zum Imposter').click();
		await expect.element(button('Imposter aufdecken')).toBeVisible();
		await expect.element(control()).not.toBeInTheDocument();
		await button('Imposter aufdecken').click();
		await expect.element(page.getByTestId('unmasked')).toBeVisible();
		await expect.element(control()).not.toBeInTheDocument();
	});

	it('Scenario: Imposter control follows a skip', async () => {
		serve([
			{ pairId: PAIR.id, playerIds: [1] },
			{ pairId: TRIP.id, playerIds: [] }
		]);
		show(deal(saved, [PAIR, TRIP], ids));

		await expect.element(control()).toBeVisible();
		const first = await names();
		await button('Überspringen').first().click();
		await page.getByRole('dialog').getByRole('button', { name: 'Überspringen', exact: true }).click();
		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
		await expect.element(control()).toBeVisible();
		const second = await names();

		expect([first, second].sort()).toEqual([[], ['Alex']]);
	});

	it('Scenario: Imposter history loaded once per deal', async () => {
		const fetched = serve();
		show(deal(saved, [PAIR], ids));
		await expect.element(control()).toBeVisible();
		for (const name of saved) await view(name);
		await expect.element(button('Crew-Frage aufdecken')).toBeVisible();
		await expect.element(control()).toBeVisible();

		expect(fetched.mock.calls.filter(([url]) => String(url) === '/api/imposter/played')).toHaveLength(1);
	});
});
