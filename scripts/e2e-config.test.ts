import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, expect, test, vi } from 'vitest';

async function loadConfig(ci: boolean) {
	vi.resetModules();
	vi.stubEnv('CI', ci ? '1' : undefined);
	return (await import('../playwright.config.ts')).default;
}

afterEach(() => {
	vi.unstubAllEnvs();
});

// one test in a throwaway project that runs with the repo's CI retries; `body` decides each attempt
async function runUnderCiRetries(body: string) {
	const { retries } = await loadConfig(true);
	const dir = mkdtempSync(join(tmpdir(), 'retries-'));
	try {
		symlinkSync(resolve('node_modules'), join(dir, 'node_modules'));
		writeFileSync(join(dir, 'playwright.config.ts'), `export default { testDir: '.', retries: ${retries} };\n`);
		writeFileSync(
			join(dir, 'retry.test.ts'),
			`import { expect, test } from '@playwright/test';\ntest('attempt', async ({}, testInfo) => { ${body} });\n`
		);
		const run = spawnSync(resolve('node_modules/.bin/playwright'), ['test', '--reporter=json'], {
			cwd: dir,
			env: { ...process.env, CI: '1' },
			encoding: 'utf8'
		});
		return { status: run.status, stderr: run.stderr, report: JSON.parse(run.stdout) };
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

test('Scenario: CI retries a failing e2e test once', async () => {
	const config = await loadConfig(true);

	expect(config.retries).toBe(1);
	expect(config.use?.trace).toBe('retain-on-failure');
});

test('Scenario: Local e2e runs do not retry', async () => {
	const config = await loadConfig(false);

	expect(config.retries).toBe(0);
});

test('Scenario: A test that passes on retry is flaky, not red', async () => {
	const { status, stderr, report } = await runUnderCiRetries('expect(testInfo.retry).toBeGreaterThan(0);');

	expect(status, stderr).toBe(0);
	expect(report.suites[0].specs[0].tests[0].status).toBe('flaky');
	expect(report.stats.flaky).toBe(1);
}, 60_000);

test('Scenario: A test that fails twice stays red', async () => {
	const { status, report } = await runUnderCiRetries('expect(testInfo.retry).toBe(-1);');

	expect(status).not.toBe(0);
	expect(report.suites[0].specs[0].tests[0].status).toBe('unexpected');
	expect(report.suites[0].specs[0].tests[0].results).toHaveLength(2);
	expect(report.stats.unexpected).toBe(1);
}, 60_000);

test('Scenario: CI runs three workers, local runs two', async () => {
	expect((await loadConfig(true)).workers).toBe(3);
	expect((await loadConfig(false)).workers).toBe(2);
});

const e2eSources = () =>
	readdirSync('e2e')
		.filter((f) => f.endsWith('.ts'))
		.map((f) => [join('e2e', f), readFileSync(join('e2e', f), 'utf8')] as const);

test('Scenario: Every e2e file uses the worker fixture', async () => {
	const config = await loadConfig(false);

	expect(config.webServer).toBeUndefined();
	const tests = e2eSources().filter(([f]) => f.endsWith('.test.ts'));
	expect(tests.length).toBeGreaterThan(0);
	for (const [file, source] of tests) expect(source, file).toMatch(/import \{[^}]*\btest\b[^}]*\} from '\.\/fixtures(\.ts)?'/);
	for (const [file, source] of e2eSources().filter(([f]) => f !== join('e2e', 'fixtures.ts')))
		expect(source, file).not.toMatch(/import \{[^}]*\btest\b[^}]*\} from '@playwright\/test'/);
});

const e2eTree = (dir = 'e2e'): (readonly [string, string])[] =>
	readdirSync(dir, { withFileTypes: true, recursive: true })
		.filter((e) => e.isFile() && e.name.endsWith('.ts'))
		.map((e) => join(e.parentPath, e.name))
		.map((f) => [f, readFileSync(f, 'utf8')] as const);

// `test.setTimeout(…)` sets a budget; any other setTimeout is a sleep
const FIXED_WAIT = /waitForTimeout|networkidle|(?<!\b(?:test|testInfo)\.)\bsetTimeout\b/;
const WALL_CLOCK = /\bDate\.now\b|\bperformance\.now\b/;

function violations(file: string, source: string, rule: RegExp) {
	return source.split('\n').flatMap((text, i) => (rule.test(text) ? [`${file}:${i + 1}: ${text.trim()}`] : []));
}

test('Scenario: No fixed waits in e2e', () => {
	const tree = e2eTree();
	expect(tree.length).toBeGreaterThan(40);
	expect(tree.flatMap(([file, source]) => violations(file, source, FIXED_WAIT))).toEqual([]);
});

test('Scenario: A setTimeout sleep fails the wait guard', () => {
	const sleep = 'await page.evaluate(() => new Promise((r) => setTimeout(r, 200)));';
	const budgets = 'test.setTimeout(90_000);\nawait page.clock.runFor(1000);';

	expect(violations('sleep.test.ts', `await page.goto('/');\n${sleep}`, FIXED_WAIT)).toEqual([`sleep.test.ts:2: ${sleep}`]);
	expect(violations('budgets.test.ts', budgets, FIXED_WAIT)).toEqual([]);
	expect(violations('windowed.test.ts', 'await new Promise((r) => window.setTimeout(r, 50));', FIXED_WAIT)).toHaveLength(1);
	expect(violations('timers.test.ts', "import { setTimeout as sleep } from 'node:timers/promises';", FIXED_WAIT)).toHaveLength(1);
	expect(violations('info.test.ts', 'testInfo.setTimeout(30_000);', FIXED_WAIT)).toEqual([]);
	expect(violations('fixed.test.ts', "await page.waitForTimeout(100);\nawait page.waitForLoadState('networkidle');", FIXED_WAIT)).toHaveLength(2);
});

test('Scenario: No wall-clock timing in e2e', () => {
	const sample = 'const t0 = Date.now();\nconst t1 = performance.now();\nawait page.clock.runFor(1000);';

	expect(violations('clock.test.ts', sample, WALL_CLOCK)).toHaveLength(2);
	expect(e2eTree().flatMap(([file, source]) => violations(file, source, WALL_CLOCK))).toEqual([]);
});

test('Scenario: Cut e2e files are gone', () => {
	const cut = ['smoke.test.ts', 'look.test.ts', 'ui-text.test.ts', 'clocktower-atmosphere.test.ts', 'clocktower-night-layout.test.ts'];
	const tree = e2eTree();

	expect(tree.length).toBeGreaterThan(40);
	expect(tree.map(([file]) => file).filter((file) => cut.includes(file.replace(/^e2e[\\/]/, '')))).toEqual([]);
	expect(tree.flatMap(([file, source]) => violations(file, source, /\.screenshot\(/))).toEqual([]);
});
