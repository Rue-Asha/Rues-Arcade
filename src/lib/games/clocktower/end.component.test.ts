import { describe, expect, it } from 'vitest';
import { characters } from './characters.ts';
import { seated } from './fixtures.ts';
import { all, type Host, mount } from './host.ts';
import { day1, evilWin, ghostless, goodWin, nightEnd, play, starpass } from './scenes.ts';

const heading = (screen: Host, name: string) => screen.getByRole('heading', { name, exact: true });
const weiter = (screen: Host) => screen.getByRole('button', { name: 'Weiter', exact: true });
const normal = (el: { element(): Element }) => el.element().textContent!.replace(/\s+/g, ' ').trim();
const rows = () => all('[data-testid="end-row"]');

describe('end screens', () => {
	it('Scenario: Teaser names no team', async () => {
		const { screen } = await mount(goodWin());
		await expect.element(heading(screen, 'Das Spiel ist vorbei')).toBeVisible();
		await expect.element(weiter(screen)).toBeVisible();

		const text = document.body.innerText.toLowerCase();
		for (const word of ['gut', 'böse', 'dämon', 'gewinnt']) expect(text, word).not.toContain(word);
		for (const c of characters) expect(text, c.name).not.toContain(c.name.toLowerCase());
		expect(rows()).toHaveLength(0);
	});

	it('Scenario: Reveal shows the winning team and every seat', async () => {
		const { screen } = await mount(ghostless(goodWin(), 6));
		await weiter(screen).click();

		await expect.poll(() => normal(screen.getByTestId('winner'))).toBe('Das Gute gewinnt');
		await expect.poll(() => rows().length).toBe(7);
		const groups = all('[data-testid="end-group"]');
		expect(groups.map((g) => g.querySelector('h1, h2, h3, h4')!.textContent!.trim())).toEqual(['Gut', 'Böse']);
		const text = (name: string) =>
			all('[data-testid="end-group"]')
				.find((g) => g.querySelector('h1, h2, h3, h4')!.textContent!.trim() === name)!
				.querySelectorAll<HTMLElement>('[data-testid="end-row"]')
				.values()
				.map((el) => el.innerText.replace(/\s+/g, ' ').trim())
				.toArray();
		// seat 6 was the Poisoner until the starpass and is the Imp now; seat 7 died as the old Imp and spent its vote
		expect(text('Gut')).toEqual([
			'1 Alex Washerwoman lebt',
			'2 Bo Empath lebt',
			'3 Cleo Monk lebt',
			'4 Dani Ravenkeeper lebt',
			'5 Eli Drunk (glaubte: Chef) lebt'
		]);
		expect(text('Böse')).toEqual(['6 Fey Imp tot, Stimme übrig', '7 Gus Imp tot, keine Stimme']);
		expect(all('[data-testid="end-row"] svg')).toHaveLength(7);
		const team = (row: Element) => ['townsfolk', 'outsider', 'minion', 'demon'].find((c) => row.classList.contains(c));
		expect(rows().map(team)).toEqual(['townsfolk', 'townsfolk', 'townsfolk', 'townsfolk', 'outsider', 'demon', 'demon']);
		await expect.poll(() => normal(screen.getByTestId('history'))).toBe('Nacht 2: Starpass von Gus (#7) zu Fey (#6), davor Poisoner');
		await expect.element(screen.getByRole('button', { name: 'Zurück zum Start', exact: true })).toBeVisible();
	});

	it('Reveal lists a takeover and a starpass of the same night', async () => {
		// the Imp (seat 8) is executed, the Scarlet Woman (seat 7) takes over at dusk and passes on to the Poisoner (seat 6)
		const roles = ['chef', 'investigator', 'monk', 'ravenkeeper', 'slayer', 'poisoner', 'scarlet-woman', 'imp'] as const;
		const dusk = play(day1(seated([...roles])), [{ type: 'execute', seat: 7 }, { type: 'next' }, { type: 'next' }]);
		const taken = play(dusk, [{ type: 'answer', yes: true }]);
		const day2 = play(nightEnd(starpass(taken, 5), [6]), [{ type: 'next' }, { type: 'next' }, { type: 'timer', minutes: null, now: 0 }]);
		const { screen } = await mount(play(day2, [{ type: 'execute', seat: 5 }, { type: 'next' }]));
		await weiter(screen).click();

		await expect.poll(() => normal(screen.getByTestId('winner'))).toBe('Das Gute gewinnt');
		await expect
			.poll(() => all('[data-testid="history"] p').map((p) => p.textContent!.trim()))
			.toEqual([
				'Nacht 2: Scarlet Woman Gus (#7) wird zum Imp, davor Hana (#8)',
				'Nacht 2: Starpass von Gus (#7) zu Fey (#6), davor Poisoner'
			]);
	});

	it('Reveal names evil as the winner', async () => {
		const { screen } = await mount(evilWin());
		await weiter(screen).click();
		await expect.poll(() => normal(screen.getByTestId('winner'))).toBe('Das Böse gewinnt');
		await expect.poll(() => all('[data-testid="end-group"]').map((g) => g.querySelector('h1, h2, h3, h4')!.textContent!.trim())).toEqual(['Böse', 'Gut']);
		expect(rows()).toHaveLength(5);
		await expect.poll(() => normal(screen.getByTestId('history'))).toBe('Der Dämon blieb Dani (#4)');
	});
});
