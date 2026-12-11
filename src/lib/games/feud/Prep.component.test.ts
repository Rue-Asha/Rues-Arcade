import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { board } from '#lib/content/survey.ts';
import type { Survey } from '#lib/content/types.ts';
import { render } from '#lib/testing/component.ts';
import { playerId } from '#lib/players.ts';
import { roster } from '#lib/roster.svelte.ts';
import Prep from './Prep.svelte';
import type { Played } from './prep.ts';

const SAVED = ['Alex', 'Bo', 'Cleo', 'Dani', 'Extra'].map((name, i) => ({ id: i + 1, name }));
const CREW = SAVED.slice(0, 4).map((p) => ({ id: playerId(p.id), name: p.name }));

const survey = (id: number, question: string, answers: [string, number][]): Survey => ({
	id,
	question,
	answers: answers.map(([text, points]) => ({ text, points }))
});

// entered out of order: the card lists the answers by points
const EIGHT = survey(1, 'Nenne etwas, das voller Löcher sein kann', [
	['Sieb', 12],
	['Käse', 40],
	['Zahn', 5],
	['Socke', 20],
	['Lappen', 2],
	['Netz', 10],
	['Strumpf', 3],
	['Hose', 8]
]);
const PARTY = survey(2, 'Nenne etwas, das auf Partys immer ausgeht', [
	['Getränke', 45],
	['Chips', 20],
	['Kuchen', 12]
]);
const GHOST = survey(3, 'Was würdest du tun, wenn du einen Geist siehst?', [
	['Schreien', 50],
	['Weglaufen', 30],
	['Winken', 20]
]);
const SURVEYS = [EIGHT, PARTY, GHOST];

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

// the app's database answers these requests in e2e; here they are served from memory
function serve(played: Played[]) {
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: RequestInfo | URL) => json(String(input).endsWith('/api/players') ? SAVED : played))
	);
}

async function prep(played: Played[] = [], rounds = 3) {
	serve(played);
	await roster.ready();
	return render(Prep, {
		teams: [
			{ name: 'Team A', players: [CREW[0].id, CREW[2].id] },
			{ name: 'Team B', players: [CREW[1].id, CREW[3].id] }
		],
		players: CREW,
		rounds,
		surveys: SURVEYS,
		onstart: vi.fn(),
		onback: vi.fn()
	});
}

const card = (s: Survey) => page.getByRole('list', { name: 'Alle Umfragen' }).getByRole('listitem').filter({ hasText: s.question });
const slot = (i: number) => page.getByRole('list', { name: 'Gewählte Umfragen' }).getByRole('listitem').nth(i);
const answers = (parent: ReturnType<typeof card>) =>
	parent.getByRole('list', { name: 'Antworten' }).getByRole('listitem').elements().map((el) => el.textContent!.replace(/\s+/g, ''));
const toggle = (parent: ReturnType<typeof card>) => parent.getByRole('button', { name: 'Gespielt mit', exact: true });
const byPoints = (s: Survey) => board(s).map((a) => `${a.text}${a.points}`);
const expanded = () => page.getByRole('button', { name: 'Gespielt mit', exact: true, expanded: true }).elements();

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('Feud prep cards', () => {
	it('Scenario: Feud prep card shows all answers', async () => {
		await prep();

		await expect.element(card(EIGHT).getByText(EIGHT.question, { exact: true })).toBeVisible();
		expect(answers(card(EIGHT))).toEqual(byPoints(EIGHT));
	});

	it('Scenario: Feud picked slot shows the survey', async () => {
		await prep();

		await card(PARTY).getByRole('button', { name: 'Wählen', exact: true }).click();

		await expect.element(slot(0).getByText(PARTY.question, { exact: true })).toBeVisible();
		expect(slot(0).getByRole('list', { name: 'Antworten' }).getByRole('listitem').elements().map((el) => el.textContent!.replace(/\s+/g, ''))).toEqual(byPoints(PARTY));
		await expect.element(slot(0).getByRole('button', { name: 'Entfernen', exact: true })).toBeVisible();
	});

	it('Scenario: Feud played-with section collapses per card', async () => {
		const played = [{ surveyId: PARTY.id, playerIds: [SAVED[0].id] }];
		const first = await prep(played);

		await expect.element(card(PARTY).getByText('1 von 4 kennen sie', { exact: true })).toBeVisible();
		await expect.element(toggle(card(PARTY))).toHaveAttribute('aria-expanded', 'false');
		await toggle(card(PARTY)).click();

		await expect.element(toggle(card(PARTY))).toHaveAttribute('aria-expanded', 'true');
		await expect.element(card(PARTY).getByRole('group', { name: 'Spielerliste' })).toBeVisible();
		expect(page.getByRole('group', { name: 'Spielerliste' }).elements()).toHaveLength(1);
		expect(expanded()).toHaveLength(1);
		await expect.element(toggle(card(GHOST))).toHaveAttribute('aria-expanded', 'false');
		await expect.element(card(GHOST).getByText('neu', { exact: true })).toBeVisible();

		await first.unmount();
		await prep(played);
		await expect.element(card(PARTY).getByText('1 von 4 kennen sie', { exact: true })).toBeVisible();
		expect(page.getByRole('group', { name: 'Spielerliste' }).elements()).toHaveLength(0);
		expect(expanded()).toHaveLength(0);
	});

	it('Scenario: Feud played-with section with nobody on the list', async () => {
		await prep();

		await toggle(card(PARTY)).click();

		const list = card(PARTY).getByRole('group', { name: 'Spielerliste' });
		await expect.element(list.getByText('Noch niemand.', { exact: true })).toBeVisible();
		expect(list.getByRole('button').elements().map((el) => el.textContent!.replace(/\s+/g, ' ').trim())).toEqual(
			SAVED.map((p) => `+ ${p.name}`)
		);
	});
});
