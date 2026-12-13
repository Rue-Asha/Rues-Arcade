import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const scripts: Record<string, string> = pkg.scripts;

function playwrightCalls(chain: string, seen = new Set<string>()): string[] {
	const calls: string[] = [];
	for (const step of chain.split('&&').map((s) => s.trim())) {
		const run = step.match(/^npm run (\S+)(?: -- (.*))?$/);
		if (run && scripts[run[1]] && !seen.has(run[1])) {
			seen.add(run[1]);
			calls.push(...playwrightCalls(`${scripts[run[1]]} ${run[2] ?? ''}`.trim(), seen));
		} else if (/\bplaywright test\b/.test(step)) calls.push(step);
	}
	return calls;
}

test('Scenario: Local proof:full skips nightly tests like the PR gate', () => {
	const gate = readFileSync('.github/workflows/gate.yml', 'utf8');
	expect(gate).toMatch(/--grep-invert @nightly/);
	const calls = playwrightCalls(scripts['proof:full']);
	expect(calls.length).toBeGreaterThan(0);
	for (const call of calls) expect(call).toMatch(/--grep-invert @nightly/);
});

test('Scenario: Nightly keeps running every tier', () => {
	const nightly = readFileSync('.github/workflows/nightly.yml', 'utf8');
	expect(nightly).toMatch(/test:e2e|playwright test/);
	expect(nightly).not.toMatch(/--grep-invert/);
});

test('Scenario: The web Harness declares proof-full-skip', () => {
	const harness = readFileSync('AGENTS.md', 'utf8').split(/^## /m).find((s) => s.startsWith('Harness'))!;
	const line = harness.match(/^- proof-full-skip: (.+)$/m);
	expect(line).not.toBeNull();
	const globs = line![1].split(',').map((g) => g.trim().replace(/^`|`$/g, ''));
	const match = (path: string, glob: string) =>
		new RegExp(`^${glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`).test(path);
	const tracked = execSync('git ls-files src e2e', { encoding: 'utf8' }).split('\n').filter(Boolean);
	const real = tracked.filter((f) => !/^src\/.*\.(component\.)?test\.ts$/.test(f));
	expect(real.length).toBeGreaterThan(0);
	for (const path of [...real, 'src/lib/a.ts', 'src/routes/+page.svelte', 'e2e/x.spec.ts', 'src/lib/x.md'])
		for (const g of globs) expect(match(path, g), `${g} matches ${path}`).toBe(false);
	for (const path of ['src/lib/x.test.ts', 'src/lib/x.component.test.ts', 'README.md', 'docs/a.md'])
		expect(globs.some((g) => match(path, g)), path).toBe(true);
});
