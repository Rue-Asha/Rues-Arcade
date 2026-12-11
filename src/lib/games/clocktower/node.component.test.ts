import { describe, expect, it, onTestFinished } from 'vitest';
import { clocktower } from './engine.ts';
import { F15, F7, seated } from './fixtures.ts';
import { all, mount, seatOf } from './host.ts';
import { day1, ghost, ghostless, nightEnd, play, reveal } from './scenes.ts';
import type { ClocktowerState } from './types.ts';

const NAMES = ['Alex', 'Bo', 'Cleo', 'Dani', 'Eli', 'Fey', 'Gus', 'Hana', 'Ida', 'Jo', 'Kai', 'Lu', 'Mo', 'Nia', 'Ole'];

const board = (n: number): ClocktowerState =>
	clocktower.init({ players: NAMES.slice(0, n).map((name) => ({ id: name.toLowerCase(), name })), config: {}, content: [], seed: 5 });

// the first night step that shows the circle
function atCircle(s: ClocktowerState): ClocktowerState {
	let t = reveal(s);
	while (t.night!.screens[t.night!.at].screen !== 'circle') t = play(t, [{ type: 'next' }]);
	return t;
}

// Dani (seat 4) nominated by Alex (seat 1): the clock points at her
const clock = (s: ClocktowerState) => play(day1(s), [{ type: 'nominee', seat: 3 }, { type: 'nominate', nominator: 0 }]);

// night 2 after Bo's execution, on the death step
function deathStep(s: ClocktowerState): ClocktowerState {
	let t = play(day1(s), [{ type: 'execute', seat: 1 }, { type: 'next' }]);
	while (t.night!.screens[t.night!.at].screen !== 'deaths') t = play(t, [{ type: 'next' }]);
	return t;
}

// dawn of day 2 with Cleo (seat 3) dead in the night, past "Alle aufwachen"
const dawn = (s: ClocktowerState) => play(nightEnd(play(day1(s), [{ type: 'execute', seat: 1 }, { type: 'next' }]), [2]), [{ type: 'next' }]);

const LONG = 'Bartholomäus';
// seat 7 gets a name too long for any node
const long = (s: ClocktowerState): ClocktowerState => ({
	...s,
	seats: s.seats.map((x, i) => (i === 6 ? { ...x, player: { ...x.player, name: LONG } } : x))
});

// every seat's number, name and accessible name as the page gives them
const seatTexts = () =>
	all('[data-circle] [data-seat]').map((el) => {
		const name = el.querySelector<HTMLElement>('.name')!;
		return {
			seat: Number(el.dataset.seat),
			label: el.getAttribute('aria-label')!,
			title: name.title,
			text: name.textContent!.trim(),
			noText: el.querySelector<HTMLElement>('.no')!.textContent!.trim()
		};
	});

describe('seat nodes', () => {
	it('Scenario: Seat node shows the name large and the number small', async () => {
		for (const n of [7, 15]) {
			const roles = n === 7 ? F7 : F15;
			const list: [string, ClocktowerState][] = [
				['setup', long(board(n))],
				['night', long(atCircle(seated(roles)))],
				['death step', long(deathStep(seated(roles)))],
				['dawn', long(dawn(seated(roles)))],
				['day', long(day1(seated(roles)))],
				['clock', long(clock(seated(roles)))]
			];
			for (const [name, state] of list) {
				await mount(state);
				const got = seatTexts();
				const label = `${name} with ${n} seats`;
				expect(got, label).toHaveLength(n);
				for (const s of got) {
					const at = `${label}, seat ${s.seat}`;
					const full = s.seat === 7 ? LONG : NAMES[s.seat - 1];
					expect(s.noText, at).toBe(String(s.seat));
					expect(s.text, at).toBe(full);
					expect(s.title, at).toBe(full);
					expect(s.label, at).toContain(`Platz ${s.seat}, ${full}`);
				}
			}
		}
	});

	// Dani (seat 4) on the block with 4 votes
	const blocked = () =>
		play(day1(seated(F7)), [
			{ type: 'nominee', seat: 3 }, { type: 'nominate', nominator: 0 }, { type: 'vote' }, { type: 'swept' },
			{ type: 'count', votes: 4 }, { type: 'confirm' }, { type: 'next' }
		]);

	it('Scenario: Block badge replaces the outline', async () => {
		const picker = play(blocked(), [{ type: 'nominee', seat: 5 }]);
		const screens: [string, ClocktowerState][] = [
			['grimoire', blocked()],
			['picker', picker],
			['clock', play(picker, [{ type: 'nominate', nominator: 1 }])]
		];
		for (const [name, state] of screens) {
			await mount(state);
			expect(all('[data-badge="block"]'), name).toHaveLength(1);
			const badge = all('[data-seat="4"] [data-badge="block"]');
			expect(badge, name).toHaveLength(1);
			expect(badge[0].getAttribute('aria-hidden'), name).toBe('true');
			expect(badge[0].querySelector('svg')!.getAttribute('aria-hidden'), name).toBe('true');
			expect(document.body.innerText, name).not.toContain('▼');
		}
	});

	it('Scenario: Ghost-vote badge shows whether the vote is left', async () => {
		const { screen } = await mount(ghostless(ghost(day1(seated(F7)), 1), 4));
		const left = all('[data-seat="2"] [data-badge="ghost"]');
		const spent = all('[data-seat="5"] [data-badge="ghost"]');

		expect(left).toHaveLength(1);
		expect(left[0].hasAttribute('data-spent')).toBe(false);
		expect(left[0].querySelectorAll('[data-strike]')).toHaveLength(0);
		// greyed out and struck through
		expect(spent).toHaveLength(1);
		expect(spent[0].hasAttribute('data-spent')).toBe(true);
		expect(spent[0].querySelectorAll('[data-strike]')).toHaveLength(1);

		for (const [b] of [left, spent]) {
			expect(b.getAttribute('aria-hidden')).toBe('true');
			expect(b.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
		}
		await expect.element(screen.getByRole('button', { name: 'Platz 2, Bo, tot, Stimme', exact: true })).toBeVisible();
		await expect.element(screen.getByRole('button', { name: 'Platz 5, Eli, tot, keine Stimme', exact: true })).toBeVisible();
		const text = document.body.innerText;
		expect(text).not.toContain('✕ ●');
		expect(text).not.toContain('✕ ○');
	});

	it('Scenario: Seat tap vibrates where supported', async () => {
		const proto = Navigator.prototype as { vibrate?: unknown };
		const original = Object.getOwnPropertyDescriptor(proto, 'vibrate');
		onTestFinished(() => void (original ? Object.defineProperty(proto, 'vibrate', original) : delete proto.vibrate));
		const calls: unknown[] = [];
		Object.defineProperty(proto, 'vibrate', { configurable: true, value: (p: unknown) => (calls.push(p), true) });

		// Dani (seat 4) is dead
		const { screen } = await mount(ghost(day1(seated(F7)), 3));
		await seatOf(screen, 2).click();
		await expect.element(screen.getByRole('dialog')).toBeVisible();
		expect(calls).toEqual([10]);

		await screen.getByRole('dialog').getByRole('button', { name: 'Nominieren', exact: true }).click();
		await expect.element(seatOf(screen, 4)).toHaveAttribute('title', 'ist tot');
		await seatOf(screen, 4).click({ force: true });
		expect(calls).toEqual([10]);

		delete proto.vibrate;
		const errors: unknown[] = [];
		const record = (e: ErrorEvent) => errors.push(e.error);
		window.addEventListener('error', record);
		onTestFinished(() => window.removeEventListener('error', record));
		const bare = await mount(ghost(day1(seated(F7)), 3));
		expect('vibrate' in navigator).toBe(false);
		await seatOf(bare.screen, 2).click();
		await expect.element(bare.screen.getByRole('dialog')).toBeVisible();
		expect(errors).toEqual([]);
	});
});
