import { clocktower } from './engine.ts';
import { F5, seated } from './fixtures.ts';
import type { CharacterId, ClocktowerAction, ClocktowerState } from './types.ts';

// States for the component tests, built the way a game plays them. An action the reducer ignores is a mistake in the
// test's script, so `play` fails loudly instead of handing back a state that only looks right.
export function play(state: ClocktowerState, actions: ClocktowerAction[]): ClocktowerState {
	return actions.reduce((s, action, i) => {
		const next = clocktower.reduce(s, action);
		if (next === s) throw new Error(`action ${i} (${JSON.stringify(action)}) changed nothing in phase ${clocktower.phase(s)}`);
		return next;
	}, state);
}

export const T0 = Date.UTC(2026, 9, 14, 20, 0, 0);

export const next = (n: number): ClocktowerAction[] => Array.from({ length: n }, () => ({ type: 'next' }));

// From the reveal of seat 1 to dusk of night 1: every card shown and hidden.
export const reveal = (s: ClocktowerState) =>
	play(s, s.seats.flatMap((): ClocktowerAction[] => [{ type: 'show' }, { type: 'hide' }]));

// From the reveal of seat 1 to dawn of day 1: night 1 tapped through.
export function toDawn(s: ClocktowerState): ClocktowerState {
	const n1 = reveal(s);
	return play(n1, next(n1.night!.screens.length));
}

// Dawn of day 1 on its timer screen (wake and deaths passed).
export const atTimer = (s: ClocktowerState) => play(toDawn(s), next(2));

// The day-1 grimoire, with or without a timer of `minutes` started at T0.
export const day1 = (s: ClocktowerState, minutes: number | null = null) =>
	play(atTimer(s), [{ type: 'timer', minutes, now: T0 }]);

// Tonight's screens tapped through, `deaths` recorded; ends on the wake screen of dawn.
export function nightEnd(s: ClocktowerState, deaths: number[]): ClocktowerState {
	let t = s;
	while (t.phase.kind === 'night' && t.night!.screens[t.night!.at].screen !== 'deaths') t = play(t, next(1));
	return play(t, [{ type: 'deaths', seats: deaths }]);
}

export function ghostless(s: ClocktowerState, ...seats: number[]): ClocktowerState {
	return { ...s, seats: s.seats.map((x, i) => (seats.includes(i) ? { ...x, alive: false, ghostVote: false } : x)) };
}

export function ghost(s: ClocktowerState, ...seats: number[]): ClocktowerState {
	return { ...s, seats: s.seats.map((x, i) => (seats.includes(i) ? { ...x, alive: false, ghostVote: true } : x)) };
}

// `nominee` nominated by `nominator`, voted to `count`, confirmed and back on the grimoire.
export const votes = (nominee: number, nominator: number, count: number): ClocktowerAction[] => [
	{ type: 'nominee', seat: nominee }, { type: 'nominate', nominator }, { type: 'vote' }, { type: 'swept' },
	{ type: 'count', votes: count }, { type: 'confirm' }, { type: 'next' }
];

// Good wins: the Imp (seat 7) passes the demon to the Poisoner (seat 6) on night 2 and the new Imp is executed on
// day 2. The Drunk (seat 5) believes the Chef.
export const GOOD: CharacterId[] = ['washerwoman', 'empath', 'monk', 'ravenkeeper', 'drunk', 'poisoner', 'imp'];

// Tonight's Imp step is open and the Imp passes the demon to `to`.
export function starpass(s: ClocktowerState, to: number): ClocktowerState {
	let t = s;
	for (;;) {
		const n = t.night!;
		const here = n.screens[n.at];
		if ('step' in here && n.steps[here.step].kind === 'imp') break;
		t = play(t, next(1));
	}
	return play(t, [{ type: 'starpass', seat: to }]);
}

const toDay = (s: ClocktowerState) => play(s, [...next(2), { type: 'timer', minutes: null, now: 0 }]);

// The teaser of a game good wins after a starpass, the Drunk believing Chef.
export function goodWin(): ClocktowerState {
	const night2 = play(day1(seated(GOOD, { believed: 'chef' })), [{ type: 'endDay' }, { type: 'next' }]);
	return play(toDay(nightEnd(starpass(night2, 5), [6])), [{ type: 'execute', seat: 5 }, { type: 'next' }]);
}

// The teaser of a game evil wins: an execution on day 1, a night death, an execution on day 2 leaves two alive.
export function evilWin(): ClocktowerState {
	const night2 = play(day1(seated(F5)), [{ type: 'execute', seat: 1 }, { type: 'next' }]);
	return play(toDay(nightEnd(night2, [0])), [{ type: 'execute', seat: 4 }, { type: 'next' }]);
}
