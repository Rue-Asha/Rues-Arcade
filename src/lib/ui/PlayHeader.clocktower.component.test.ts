import { describe, expect, it } from 'vitest';
import { cleanup } from 'vitest-browser-svelte';
import { render } from '#lib/testing/component.ts';
import { F5, F7, firstDay, seated } from '#lib/games/clocktower/fixtures.ts';
import { styled } from '#lib/games/clocktower/host.ts';
import { entry } from '#lib/games/clocktower/index.ts';
import { day1, goodWin, nightEnd, play, reveal, T0, votes } from '#lib/games/clocktower/scenes.ts';
import type { ClocktowerState } from '#lib/games/clocktower/types.ts';
import PlayHeader from './PlayHeader.svelte';

const F8 = [...F7, 'soldier' as const];

// the header the play route shows for a Clocktower state
async function header(state: ClocktowerState) {
	cleanup();
	const screen = await render(PlayHeader, { name: entry.def.name, label: 'Läuft', status: entry.status(state) });
	return screen.getByTestId('status');
}

describe('play header of a Clocktower game', () => {
	it('Scenario: Header shows the night or day and the alive count', async () => {
		styled('day');
		const night2 = play(day1(seated(F8)), [{ type: 'execute', seat: 1 }, { type: 'next' }]);
		await expect.element(await header(night2)).toHaveTextContent('Nacht 2 · 7 von 8 leben');

		const day2 = play(nightEnd(night2, [2]), [{ type: 'next' }, { type: 'next' }, { type: 'timer', minutes: null, now: T0 }]);
		const status = await header(day2);
		await expect.element(status).toHaveTextContent('Tag 2 · 6 von 8 leben');
		expect(getComputedStyle(status.element()).fontFamily).toContain('Alegreya Sans');
	});

	it('the status line reads night, day and game over', async () => {
		const night1 = reveal(seated(F5));
		await expect.element(await header(night1)).toHaveTextContent('Nacht 1 · 5 von 5 leben');
		await expect.element(await header(firstDay(night1))).toHaveTextContent('Tag 1 · 5 von 5 leben');
		await expect.element(await header(play(day1(seated(F7)), votes(3, 0, 4).concat({ type: 'endDay' }, { type: 'next' })))).toHaveTextContent('Nacht 2 · 6 von 7 leben');
		await expect.element(await header(goodWin())).toHaveTextContent('Spielende');
	});
});
