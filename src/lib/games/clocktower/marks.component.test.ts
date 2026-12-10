import { describe, expect, it } from 'vitest';
import { F7, seated } from './fixtures.ts';
import { all, fakeClock, type Host, mount, seatOf, seatTime, styled } from './host.ts';
import { day1, ghost, next, nightEnd, play, T0, votes } from './scenes.ts';

const button = (screen: Host, name: string) => screen.getByRole('button', { name, exact: true });
const heading = (screen: Host, name: string | RegExp) => screen.getByRole('heading', { name, exact: typeof name === 'string' });
const dialog = (screen: Host) => screen.getByRole('dialog');

// seat number -> the rings on it, in DOM order
const rings = () =>
	Object.fromEntries(
		all('[data-seat]').map((s) => [s.dataset.seat!, [...s.querySelectorAll<HTMLElement>('[data-avail]')].map((r) => r.dataset.avail!)])
	);

// the rings of an n-seat day: `all` seats have both, the others only what they are listed for; dead seats are in neither list
function expected(n: number, spec: { all?: number[]; nominee?: number[]; nominator?: number[] }) {
	return Object.fromEntries(
		Array.from({ length: n }, (_, i) => {
			const seat = i + 1;
			const kinds = [
				...(spec.all?.includes(seat) || spec.nominee?.includes(seat) ? ['nominee'] : []),
				...(spec.all?.includes(seat) || spec.nominator?.includes(seat) ? ['nominator'] : [])
			];
			return [String(seat), kinds];
		})
	);
}

const SHORT = 200;
const LIVING = [1, 3, 4, 5, 6, 7];

describe('nomination rings', () => {
	it("Scenario: Rings follow the day's nominations", async () => {
		seatTime(SHORT);
		const run = fakeClock();
		// Bo (seat 2) is dead
		const { screen } = await mount(ghost(day1(seated(F7)), 1));
		await expect.element(seatOf(screen, 7)).toBeVisible();
		await expect.poll(rings, { message: 'grimoire' }).toEqual(expected(7, { all: LIVING }));

		await seatOf(screen, 4).click();
		await dialog(screen).getByRole('button', { name: 'Nominieren', exact: true }).click();
		await expect.element(heading(screen, 'Wer nominiert Dani?')).toBeVisible();
		expect(rings(), 'picker: a pending nominee is not nominated yet').toEqual(expected(7, { all: LIVING }));
		await seatOf(screen, 1).click();
		await expect.element(button(screen, 'Abstimmung beginnen')).toBeVisible();
		const clock = { all: [3, 5, 6, 7], nominee: [1], nominator: [4] };
		expect(rings(), 'clock: Dani has no turquoise ring, Alex no orange one').toEqual(expected(7, clock));

		await button(screen, 'Zurück').click();
		await expect.element(button(screen, 'Tag beenden')).toBeVisible();
		expect(rings(), 'after Zurück both are back').toEqual(expected(7, { all: LIVING }));

		await seatOf(screen, 4).click();
		await dialog(screen).getByRole('button', { name: 'Nominieren', exact: true }).click();
		await seatOf(screen, 1).click();
		await button(screen, 'Abstimmung beginnen').click();
		await expect.poll(() => all('[data-sweep]').length).toBe(1);
		expect(rings(), 'sweep').toEqual(expected(7, clock));
		await run(1);
		await run(SHORT * 7);
		await expect.element(screen.getByTestId('count')).toBeVisible();
		expect(rings(), 'confirm').toEqual(expected(7, clock));
		await button(screen, 'Bestätigen').click();
		await expect.element(button(screen, 'Weiter')).toBeVisible();
		expect(rings(), 'result').toEqual(expected(7, clock));
		await button(screen, 'Weiter').click();
		await expect.element(button(screen, 'Tag beenden')).toBeVisible();
		expect(rings(), 'grimoire after the vote').toEqual(expected(7, clock));

		// the day ends: no ring on the execution announcement, night or dawn; the next day starts afresh
		await button(screen, 'Tag beenden').click();
		await dialog(screen).getByRole('button', { name: 'Ja, Tag beenden', exact: true }).click();
		await expect.element(heading(screen, /hingerichtet|niemand/)).toBeVisible();
		expect(all('[data-seat]')).toHaveLength(7);
		expect(rings(), 'execution announcement').toEqual(expected(7, {}));

		const ended = play(ghost(day1(seated(F7)), 1), [...votes(3, 0, 3), { type: 'endDay' }]);
		const night = play(ended, next(1));
		let host = await mount(night);
		await expect.element(button(host.screen, 'Weiter')).toBeVisible();
		expect(all('[data-avail]'), 'dusk').toHaveLength(0);
		// the night's screens up to dawn: every one that holds the circle shows no ring
		let circles = 0;
		for (let k = 2; k <= 9; k++) {
			host = await mount(play(ended, next(k)));
			if (all('[data-seat]').length > 0) {
				circles++;
				expect(all('[data-avail]'), `night screen ${k}`).toHaveLength(0);
			}
		}
		expect(circles, 'night screens with a circle').toBeGreaterThan(0);
		const dawn = nightEnd(night, [4]);
		host = await mount(dawn);
		expect(all('[data-avail]'), 'dawn wake').toHaveLength(0);
		host = await mount(play(dawn, next(1)));
		await expect.poll(() => all('[data-seat]').length).toBe(7);
		expect(Object.values(rings()).flat(), 'dawn').toEqual([]);
		host = await mount(play(dawn, [...next(2), { type: 'timer', minutes: null, now: T0 }]));
		await expect.element(button(host.screen, 'Tag beenden')).toBeVisible();
		expect(rings(), 'next day: both rings are back, the dead show none').toEqual(expected(7, { all: [1, 3, 6, 7] }));
	});

	it('Scenario: Rings follow deaths and Lebt doch by day', async () => {
		const { screen } = await mount(ghost(day1(seated(F7)), 1));
		await expect.element(seatOf(screen, 7)).toBeVisible();
		const keep = [1, 3, 4, 6, 7];
		expect(rings(), 'start').toEqual(expected(7, { all: [1, 3, 4, 5, 6, 7] }));

		await seatOf(screen, 2).click();
		await expect.element(dialog(screen).getByRole('button', { name: 'Nominieren', exact: true })).toBeEnabled();
		await dialog(screen).getByRole('button', { name: 'Schließen', exact: true }).click();
		await expect.element(dialog(screen)).not.toBeInTheDocument();
		expect(rings(), 'Bo, dead and nominable, shows none').toEqual(expected(7, { all: [1, 3, 4, 5, 6, 7] }));

		await seatOf(screen, 5).click();
		await dialog(screen).getByRole('button', { name: 'Ist gestorben', exact: true }).click();
		await expect.element(dialog(screen)).not.toBeInTheDocument();
		await expect.element(seatOf(screen, 5)).toHaveAttribute('data-dead', '');
		expect(rings(), 'Eli died: rings gone at once').toEqual(expected(7, { all: keep }));

		await seatOf(screen, 2).click();
		await dialog(screen).getByRole('button', { name: 'Lebt doch', exact: true }).click();
		await expect.element(dialog(screen)).not.toBeInTheDocument();
		await expect.element(seatOf(screen, 2)).not.toHaveAttribute('data-dead');
		expect(rings(), 'Bo is back with both rings').toEqual(expected(7, { all: [1, 2, 3, 4, 6, 7] }));
	});

	it('Scenario: Block card names the player and the votes', async () => {
		styled('day');
		const first = play(day1(seated(F7)), votes(3, 0, 4));
		const second = play(first, votes(4, 1, 5));
		const tie = play(second, votes(5, 2, 5));
		expect(tie.today!.block).toBeNull();
		for (const [state, name, count] of [[first, 'Dani', 4], [second, 'Eli', 5]] as const) {
			const { screen } = await mount(state);
			const card = screen.getByTestId('block-card');
			expect(card.elements()).toHaveLength(1);
			await expect.element(card).toMatchTextContent('Auf dem Block');
			await expect.element(card).toMatchTextContent(name);
			await expect.element(card).toMatchTextContent(`${count} Stimmen`);
			const el = card.element();
			const channels = (css: string) => {
				const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
				ctx.clearRect(0, 0, 1, 1);
				ctx.fillStyle = css;
				ctx.fillRect(0, 0, 1, 1);
				const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
				return { r, g, b, a: a / 255 };
			};
			const lum = ({ r, g, b }: { r: number; g: number; b: number }) => {
				const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
				return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
			};
			// the colour a text sits on: its nearest ancestor with an opaque background
			const behind = (n: Element) => {
				let at: Element | null = n;
				while (at && channels(getComputedStyle(at).backgroundColor).a < 1) at = at.parentElement;
				return getComputedStyle(at ?? document.body).backgroundColor;
			};
			const leaves = [...el.querySelectorAll('*')].filter(
				(n) => [...n.childNodes].some((c) => c.nodeType === Node.TEXT_NODE && c.textContent!.trim() !== '')
			);
			const size = (n: Element) => Number.parseFloat(getComputedStyle(n).fontSize);
			const biggest = leaves.reduce((a, b) => (size(b) > size(a) ? b : a));
			const own = getComputedStyle(el);
			const ground = getComputedStyle(document.body).backgroundColor;
			const shape = (svg: Element | null) => svg?.innerHTML.replace(/<!--.*?-->|\s+|class="[^"]*"/g, '') ?? null;
			const axe = shape(el.querySelector('svg'));
			const badge = shape(document.querySelector('[data-badge="block"] svg'));
			const contrast = Math.min(
				...leaves.map((n) => {
					const [hi, lo] = [lum(channels(getComputedStyle(n).color)), lum(channels(behind(n)))].sort((a, b) => b - a);
					return (hi + 0.05) / (lo + 0.05);
				})
			);
			expect(biggest.textContent!.trim(), name).toBe(`${count} Stimmen`);
			expect(leaves.filter((n) => size(n) === size(biggest)).length, name).toBe(1);
			expect(Math.min(...leaves.map(size)), name).toBeGreaterThanOrEqual(16);
			expect(contrast, name).toBeGreaterThanOrEqual(4.5);
			expect(own.backgroundColor !== ground || (Number.parseFloat(own.borderTopWidth) > 0 && channels(own.borderTopColor).a > 0), name).toBe(true);
			expect(axe !== null && axe === badge, name).toBe(true);
		}
		const { screen } = await mount(tie);
		await expect.element(button(screen, 'Tag beenden')).toBeVisible();
		expect(screen.getByTestId('block-card').elements()).toHaveLength(0);
	});
});
