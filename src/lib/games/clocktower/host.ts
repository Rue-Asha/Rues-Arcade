import { onTestFinished, vi } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup } from 'vitest-browser-svelte';
import { render } from '#lib/testing/component.ts';
import appCss from '../../../app.css?inline';
import { clocktower } from './engine.ts';
import { T0 } from './scenes.ts';
import Screen from './Screen.svelte';
import type { ClocktowerAction, ClocktowerState } from './types.ts';

// The play route's loop without the route: Screen shows `state`, every dispatch goes through the reducer and the
// result is shown again. `game.state` is what the route would have saved. A second mount replaces the first.
export async function mount(initial: ClocktowerState) {
	cleanup();
	const game = { state: initial, actions: [] as ClocktowerAction[] };
	const props = { state: initial, dispatch };
	const screen = await render(Screen, props);
	function dispatch(action: ClocktowerAction) {
		game.actions.push(action);
		game.state = clocktower.reduce(game.state, action);
		void screen.rerender({ state: game.state, dispatch });
	}
	return { screen, game };
}

export type Host = Awaited<ReturnType<typeof mount>>['screen'];

// a seat by its number, found by its accessible name ("Platz 2, Bo, tot, Stimme")
export const seatOf = (screen: Host, n: number) => screen.getByRole('button', { name: new RegExp(`^Platz ${n},`) });

// every element in the page that matches `css`; read it inside expect.poll, the page updates a tick after a click
export const all = (css: string) => [...document.querySelectorAll<HTMLElement>(css)];

// the first element that matches `css` right now, as a locator; for what has no role or accessible name to find it by
export const locate = (css: string) => page.elementLocator(document.querySelector(css) as Element);

// The app's stylesheet and the Clocktower theme for a test that asserts a computed style. Other tests leave them out:
// with the stylesheet in, Playwright waits for every entrance animation before it clicks and each test takes twice as long.
export function styled(variant: 'night' | 'day' = 'night') {
	const style = document.createElement('style');
	style.textContent = appCss;
	document.head.append(style);
	Object.assign(document.documentElement.dataset, { theme: 'clocktower', variant });
	onTestFinished(() => {
		style.remove();
		delete document.documentElement.dataset.theme;
		delete document.documentElement.dataset.variant;
	});
}

// Time stands still at T0 until the test moves it with the returned function.
export function fakeClock() {
	vi.useFakeTimers({ now: T0, toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
	onTestFinished(() => void vi.useRealTimers());
	return (ms: number) => vi.advanceTimersByTimeAsync(ms);
}

// the vote sweep spends `ms` per seat instead of 30 s
export function seatTime(ms: number) {
	const g = globalThis as { clocktowerSeatMs?: number };
	g.clocktowerSeatMs = ms;
	onTestFinished(() => void delete g.clocktowerSeatMs);
}

export function reduceMotion() {
	const query = window.matchMedia.bind(window);
	const spy = vi.spyOn(window, 'matchMedia').mockImplementation((q) =>
		q.includes('prefers-reduced-motion') ? ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList) : query(q)
	);
	onTestFinished(() => void spy.mockRestore());
}

// the page size of a test that needs one; the default is a phone, which is what the play screens are made for
export async function viewport(width: number, height: number) {
	const before = { width: window.innerWidth, height: window.innerHeight };
	await page.viewport(width, height);
	onTestFinished(() => page.viewport(before.width, before.height));
}
