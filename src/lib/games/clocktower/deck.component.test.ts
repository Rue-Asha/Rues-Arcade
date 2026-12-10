import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from '#lib/testing/component.ts';
import { sectorOf } from './circle.ts';
import { slides, voteTimeline } from './deck.ts';
import Deck from './Deck.svelte';
import { reduceMotion } from './host.ts';

const list = slides(9);
const M = list.length;

const open = (count = 9) => render(Deck, { count, onclose: vi.fn() });
type Screen = Awaited<ReturnType<typeof open>>;
const stage = (screen: Screen) => screen.getByTestId('deck-stage');
const progress = (screen: Screen) => screen.getByTestId('deck-progress');

// slides are reached by key presses in one burst
async function goTo(screen: Screen, to: number) {
	await userEvent.keyboard('{ArrowRight}'.repeat(to));
	await expect.element(progress(screen)).toHaveTextContent(`${to + 1} / ${M}`);
}

describe('explanation deck', () => {
	it('Scenario: Deck navigation by tap, swipe and keys', async () => {
		const screen = await open();
		await expect.element(progress(screen)).toHaveTextContent(`1 / ${M}`);
		const { width, height } = stage(screen).element().getBoundingClientRect();
		const y = height / 2;

		await userEvent.keyboard('{ArrowLeft}');
		await expect.element(progress(screen)).toHaveTextContent('1 / 23');

		await stage(screen).click({ position: { x: width * 0.75, y } });
		await expect.element(progress(screen)).toHaveTextContent('2 / 23');

		await userEvent.keyboard('{ArrowRight}');
		await expect.element(progress(screen)).toHaveTextContent('3 / 23');

		await userEvent.keyboard('{ArrowLeft}');
		await expect.element(progress(screen)).toHaveTextContent('2 / 23');

		await stage(screen).dropTo(stage(screen), { sourcePosition: { x: width * 0.75, y }, targetPosition: { x: width * 0.4, y } });
		await expect.element(progress(screen)).toHaveTextContent('3 / 23');

		await stage(screen).click({ position: { x: width * 0.25, y } });
		await expect.element(progress(screen)).toHaveTextContent('2 / 23');
	});

	// the entries the sheet shows right now
	const entries = () =>
		[...document.querySelectorAll<HTMLElement>('[data-testid="sheet"] li')].filter((el) => el.checkVisibility()).map((el) => el.querySelector('b')?.textContent);

	it('Scenario: Sheet on phone is two pages', async () => {
		const screen = await open();
		await goTo(screen, list.findIndex((s) => s.id === 'sheet'));
		const sheet = screen.getByTestId('sheet');
		await expect.element(sheet).toHaveAttribute('data-page', '0');

		await expect.poll(entries).toHaveLength(17);

		const { width, height } = sheet.element().getBoundingClientRect();
		const y = height / 2;
		await sheet.dropTo(sheet, { sourcePosition: { x: width * 0.8, y }, targetPosition: { x: width * 0.2, y } });
		await expect.element(sheet).toHaveAttribute('data-page', '1');
		await expect.poll(entries).toHaveLength(5);

		await sheet.dropTo(sheet, { sourcePosition: { x: width * 0.2, y }, targetPosition: { x: width * 0.8, y } });
		await expect.element(sheet).toHaveAttribute('data-page', '0');
		// the sheet's own swipe never moves the deck
		await expect.element(progress(screen)).toHaveTextContent(`${M} / ${M}`);
	});

	const N = 7;
	const timeline = voteTimeline(N);

	// the slide's looping animations, paused at `ms`; returns how many there are
	function seekVote(ms: number) {
		const root = document.querySelector('[data-slide="voting"]')!;
		const looping = document
			.getAnimations()
			.filter((a) => root.contains((a.effect as KeyframeEffect).target) && a.effect!.getTiming().iterations === Infinity);
		for (const a of looping) {
			a.pause();
			a.currentTime = ms;
		}
		return looping.length;
	}

	// seats showing red, the count shown, the lit sector, the tick count and the hand's sector, read from computed style
	function voteState() {
		const root = document.querySelector('[data-slide="voting"]')!;
		const on = (el: Element) => Number(getComputedStyle(el).opacity) > 0.5;
		const m = new DOMMatrix(getComputedStyle(root.querySelector('[data-hand]')!).transform);
		const angle = ((Math.atan2(m.b, m.a) * 180) / Math.PI + 360) % 360;
		return {
			red: [...root.querySelectorAll('[data-voter]')].filter(on).length,
			shown: [...root.querySelectorAll('[data-n]')].filter(on).map((el) => el.textContent),
			lit: [...root.querySelectorAll('[data-sector]')].filter(on).map((el) => Number(el.getAttribute('data-sector')) - 1),
			ticks: Number(root.querySelector('[data-ticks]')?.getAttribute('data-ticks')),
			angle
		};
	}

	it('Scenario: Voting slide sweeps and counts up', async () => {
		const screen = await open(N);
		await goTo(screen, slides(N).findIndex((s) => s.id === 'voting'));
		await expect.poll(() => document.querySelectorAll('[data-slide="voting"] [data-hand]').length).toBe(1);

		expect(seekVote(timeline.at[1] + 50)).toBeGreaterThan(0);
		const mid = voteState();
		expect(mid).toMatchObject({ red: 2, shown: ['2'], lit: [timeline.voters[1]], ticks: N });
		expect(sectorOf(mid.angle, N)).toBe(timeline.voters[1]);

		seekVote(timeline.handMs);
		const end = voteState();
		expect(end).toMatchObject({ red: 4, shown: ['4'], lit: [timeline.nominee], ticks: N });
		expect(sectorOf(end.angle, N)).toBe(timeline.nominee);
	});

	it('Scenario: Voting slide shows the end state under reduced motion', async () => {
		reduceMotion();
		const screen = await open(N);
		await goTo(screen, slides(N).findIndex((s) => s.id === 'voting'));
		await expect.poll(() => document.querySelectorAll('[data-slide="voting"] [data-hand]').length).toBe(1);
		const end = voteState();
		expect(end).toMatchObject({ red: 4, shown: ['4'], lit: [timeline.nominee], ticks: N });
		expect(sectorOf(end.angle, N)).toBe(timeline.nominee);
	});
});
