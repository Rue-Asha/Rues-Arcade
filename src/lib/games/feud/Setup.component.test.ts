import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import type { Survey } from '#lib/content/types.ts';
import type { Player } from '#lib/engine/types.ts';
import { render } from '#lib/testing/component.ts';
import { playerId } from '#lib/players.ts';
import Setup from './Setup.svelte';

const NAMES = ['Alex', 'Bo', 'Cleo', 'Dani', 'Emil', 'Fenja'];

const players = (n: number): Player[] =>
	Array.from({ length: n }, (_, i) => ({ id: playerId(i + 1), name: NAMES[i] ?? `Spieler ${i + 1}` }));

const surveys = (n: number): Survey[] =>
	Array.from({ length: n }, (_, i) => ({
		id: i + 1,
		question: `Frage ${i + 1}`,
		answers: [
			{ text: 'Eins', points: 50 },
			{ text: 'Zwei', points: 30 },
			{ text: 'Drei', points: 20 }
		]
	}));

// the lobby's content and played-with requests go to the app's database, so they are answered here
function serve(count: number) {
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input);
			const body = url.endsWith('/api/content/feud_surveys') ? surveys(count) : [];
			return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
		})
	);
}

async function lobby(n: number, available = 5) {
	serve(available);
	return render(Setup, { players: players(n), onstart: vi.fn() });
}

const team = (n: 1 | 2) => page.getByRole('group', { name: `Team ${n}`, exact: true });
const weiter = () => page.getByRole('button', { name: 'Weiter', exact: true });
const members = (n: 1 | 2) => team(n).getByRole('button').elements().map((el) => el.textContent!.trim());

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('Feud setup', () => {
	it('Feud setup with four players deals two teams of two', async () => {
		await lobby(4);

		await expect.element(weiter()).toBeEnabled();
		expect(team(1).getByRole('button').elements()).toHaveLength(2);
		expect(team(2).getByRole('button').elements()).toHaveLength(2);
	});

	it('Scenario: Feud teams dealt from the roster', async () => {
		await lobby(6);

		await expect.element(page.getByLabelText('Name von Team 1')).toHaveValue('Team A');
		await expect.element(page.getByLabelText('Name von Team 2')).toHaveValue('Team B');
		expect(members(1)).toEqual(['Alex', 'Cleo', 'Emil']);
		expect(members(2)).toEqual(['Bo', 'Dani', 'Fenja']);
		const rounds = page.getByRole('group', { name: 'Runden', exact: true }).getByRole('button').elements();
		expect(rounds.map((el) => el.textContent!.trim())).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
		await expect.element(page.getByRole('button', { name: '3', exact: true })).toHaveAttribute('aria-pressed', 'true');
		await expect.element(weiter()).toBeEnabled();
	});

	it('Scenario: Feud tap moves a player and Mischen keeps all players', async () => {
		await lobby(6);

		await team(1).getByRole('button', { name: 'Alex' }).click();
		await expect.element(team(2).getByRole('button', { name: 'Alex' })).toBeVisible();
		expect(team(1).getByRole('button').elements()).toHaveLength(2);
		expect(team(2).getByRole('button').elements()).toHaveLength(4);

		await page.getByRole('button', { name: 'Mischen' }).click();
		const all = [...members(1), ...members(2)].sort();
		expect(all).toEqual(NAMES.toSorted());
		expect(members(1).length).toBeGreaterThanOrEqual(2);
		expect(members(2).length).toBeGreaterThanOrEqual(2);
	});

	it('Scenario: Feud team below two blocks Weiter', async () => {
		await lobby(4);

		await team(1).getByRole('button', { name: 'Alex' }).click();

		await expect.element(weiter()).toBeDisabled();
		await expect.element(page.getByText('Jedes Team braucht mind. 2 Spieler.')).toBeVisible();
	});

	it('Scenario: Feud empty team name falls back', async () => {
		await lobby(4);

		await page.getByLabelText('Name von Team 2').fill('');
		await weiter().click();

		await expect.element(page.getByText('Team A', { exact: true })).toBeVisible();
		await expect.element(page.getByText('Team B', { exact: true })).toBeVisible();
	});

	it('Scenario: Feud identical team names rejected', async () => {
		await lobby(4);

		await page.getByLabelText('Name von Team 1').fill('Füchse');
		await page.getByLabelText('Name von Team 2').fill('füchse ');

		await expect.element(weiter()).toBeDisabled();
		await expect.element(page.getByText('Die Teams brauchen verschiedene Namen.')).toBeVisible();
	});

	it('Scenario: Feud too few surveys block start', async () => {
		await lobby(4, 3);

		await expect.element(weiter()).toBeDisabled();
		await expect.element(page.getByRole('alert')).toMatchTextContent('Für 3 Runden braucht ihr mind. 4 Umfragen, es gibt 3.');
		await expect.element(page.getByRole('link', { name: 'Umfragen anlegen' })).toHaveAttribute('href', '/spiele/family-feud/inhalte');

		await page.getByRole('button', { name: '2', exact: true }).click();
		await expect.element(weiter()).toBeEnabled();
		await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
	});
});
