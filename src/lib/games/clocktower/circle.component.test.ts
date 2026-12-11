import { describe, expect, it } from 'vitest';
import { byId, characters } from './characters.ts';
import { clocktower } from './engine.ts';
import { F7, seated } from './fixtures.ts';
import { all, locate, mount, seatOf, styled } from './host.ts';
import { day1, play, reveal } from './scenes.ts';
import type { CharacterId, ClocktowerAction, ClocktowerState } from './types.ts';

const NAMES = ['Alex', 'Bo', 'Cleo', 'Dani', 'Eli', 'Fey', 'Gus', 'Hana', 'Ida', 'Jo', 'Kai', 'Lu', 'Mo', 'Nia', 'Ole'];

const board = (n: number): ClocktowerState =>
	clocktower.init({ players: NAMES.slice(0, n).map((name) => ({ id: name.toLowerCase(), name })), config: {}, content: [], seed: 5 });

// the first night step that shows the circle
function atCircle(s: ClocktowerState): ClocktowerState {
	let t = reveal(s);
	while (t.night!.screens[t.night!.at].screen !== 'circle') t = play(t, [{ type: 'next' }]);
	return t;
}

const assign = (...ids: CharacterId[]): ClocktowerAction[] => ids.map((character, seat) => ({ type: 'assign', seat, character }));

const TEAM_TOKEN = { townsfolk: 'good', outsider: 'outsider', minion: 'evil', demon: 'demon' } as const;

// the icon in a seat with its colour and the colour the team token resolves to
function iconOf(n: number, id: CharacterId | null) {
	const el = document.querySelector(`[data-seat="${n}"]`)!;
	const icon = el.querySelector<SVGElement>('svg.icon');
	if (icon === null) return null;
	const probe = document.createElement('i');
	probe.style.color = id === null ? '' : `var(--${TEAM_TOKEN[byId[id].team]})`;
	el.append(probe);
	const want = getComputedStyle(probe).color;
	probe.remove();
	return { colour: getComputedStyle(icon).color === want, path: icon.querySelector('path')!.getAttribute('d') };
}

const sheet = (n: number) => document.querySelector(`[data-seat="${n}"]`)!.getAttribute('aria-label')!;

describe('circle', () => {
	it("Scenario: Setup circle shows each seat's character", async () => {
		styled();
		const first: CharacterId[] = ['washerwoman', 'saint', 'poisoner', 'chef', 'empath'];
		const { screen } = await mount(play(board(7), assign(...first)));

		for (const [i, id] of first.entries()) {
			const got = iconOf(i + 1, id);
			expect(got, `seat ${i + 1}`).not.toBeNull();
			expect(got!.colour, `seat ${i + 1}`).toBe(true);
			expect(got!.path, `seat ${i + 1}`).toBe(byId[id].icon);
			expect(sheet(i + 1)).toContain(byId[id].name);
		}
		for (const n of [6, 7]) {
			expect(iconOf(n, null)).toBeNull();
			expect(sheet(n)).not.toMatch(/Imp|Washerwoman|Saint|Poisoner|Chef|Empath/);
		}

		await locate('[data-character="imp"]').click();
		await seatOf(screen, 6).click();
		await expect.poll(() => iconOf(6, 'imp')?.path).toBe(byId.imp.icon);
		expect(iconOf(6, 'imp')!.colour).toBe(true);
		expect(sheet(6)).toContain('Imp');

		await seatOf(screen, 1).click();
		await seatOf(screen, 6).click();
		await expect.poll(() => iconOf(1, 'imp')?.path).toBe(byId.imp.icon);
		expect(iconOf(1, 'imp')!.colour).toBe(true);
		expect(iconOf(6, 'washerwoman')!.path).toBe(byId.washerwoman.icon);
		expect(iconOf(6, 'washerwoman')!.colour).toBe(true);
		expect(sheet(1)).toContain('Imp');
		expect(sheet(6)).toContain('Washerwoman');
	});

	it('Scenario: Public circles show no character icon', async () => {
		const states: [string, ClocktowerState][] = [
			['reveal', seated(F7)],
			['night', atCircle(seated(F7))],
			['day', day1(seated(F7))]
		];
		for (const [name, state] of states) {
			const { screen } = await mount(state);
			if (name === 'reveal') await expect.element(screen.getByRole('button', { name: 'Rolle zeigen', exact: true })).toBeVisible();
			else await expect.element(seatOf(screen, 1)).toBeVisible();
			expect(all('[data-seat] svg.icon')).toHaveLength(0);
			const labels = all('[data-seat]').map((el) => el.getAttribute('aria-label') ?? '');
			for (const label of labels) for (const c of characters) expect(label, `${name}: ${label}`).not.toContain(c.name);
		}
	});
});
