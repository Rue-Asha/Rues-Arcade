import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages;
const version = (name: string): string => lock[`node_modules/${name}`].version;

// true when `version` satisfies a peer range made of `||`-joined `^x.y.z` / `>=x.y.z` / `x.y.z` parts
const satisfies = (v: string, range: string) =>
	range.split('||').some((part) => {
		const p = part.trim();
		const [major, minor = 0, patch = 0] = v.split('.').map(Number);
		const m = p.match(/^(\^|>=|~)?\s*(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
		if (!m) return false;
		const [lo, lm, lp] = [Number(m[2]), Number(m[3] ?? 0), Number(m[4] ?? 0)];
		const atLeast = major > lo || (major === lo && (minor > lm || (minor === lm && patch >= lp)));
		if (m[1] === '>=') return atLeast;
		if (m[1] === '~') return atLeast && major === lo && minor === lm;
		if (m[1] === '^') return atLeast && major === lo;
		return v === `${lo}.${lm}.${lp}`;
	});

test('Scenario: Component packages follow vitest', () => {
	const vitest = version('vitest');
	expect(version('@vitest/browser-playwright')).toBe(vitest);
	const peer: string = lock['node_modules/vitest-browser-svelte'].peerDependencies.vitest;
	expect(satisfies(vitest, peer), `vitest-browser-svelte peer "${peer}" vs vitest ${vitest}`).toBe(true);
});
