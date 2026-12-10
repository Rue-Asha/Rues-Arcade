import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const dir = '.github/workflows';
const files = readdirSync(dir).filter((f) => f.endsWith('.yml'));
const read = (f: string) => readFileSync(`${dir}/${f}`, 'utf8');

test('Scenario: Workflow actions are pinned to commit SHAs', () => {
	expect(files).toEqual(['ci.yml', 'gate.yml', 'nightly.yml', 'release.yml']);
	for (const f of files) {
		const text = read(f);
		const remote = text.match(/^\s*(?:- )?uses: (?!\.\/).+$/gm) ?? [];
		expect(remote.length).toBeGreaterThan(0);
		for (const line of remote) expect(line, `${f}: ${line}`).toMatch(/uses: \S+@[0-9a-f]{40} # v\d/);
		expect(text, f).not.toMatch(/^\s*cache:/m);
		for (const m of text.matchAll(/uses: actions\/checkout@[^\n]*\n((?:[ \t]+.*\n)*)/g))
			expect(m[1], f).toMatch(/persist-credentials: false/);
	}
});

const gate = () => read('gate.yml');
const uploadStep = (text: string) => text.match(/^ {6}- uses: actions\/upload-artifact@[^\n]*\n(?: {8,}.*\n?)*/gm) ?? [];

test('Scenario: The check is named checks / build-and-test', () => {
	const ci = read('ci.yml');
	expect(ci).toMatch(/^name: ci$/m);
	expect(ci).toMatch(/^ {2}checks:\n {4}uses: \.\/\.github\/workflows\/gate\.yml$/m);
	expect(ci).not.toMatch(/^ {2}ci:/m);
	const g = gate();
	const jobs = g.slice(g.indexOf('\njobs:')).match(/^ {2}[\w-]+:$/gm);
	expect(jobs).toEqual(['  build-and-test:']);
	expect(g).toMatch(/^ {4}name: build-and-test$/m);
});

test('Scenario: Release still finds the push run', () => {
	expect(read('ci.yml')).toMatch(/group: ci-/);
	const tarball = uploadStep(gate()).find((s) => s.includes('name: release-tarball'));
	expect(tarball).toBeDefined();
	expect(tarball).not.toMatch(/^\s*if:/m);
	const release = read('release.yml');
	expect(release).toMatch(/--workflow ci\.yml/);
	expect(release).toMatch(/name: release-tarball/);
});

test('Scenario: A failed run uploads the report and traces', () => {
	const g = gate();
	expect(g).toMatch(/npm run test:e2e -- --reporter=list,html/);
	const report = uploadStep(g).find((s) => s.includes('playwright-report/'));
	expect(report).toBeDefined();
	expect(report).toMatch(/if: failure\(\)/);
	expect(report).toMatch(/test-results\//);
	expect(report).toMatch(/uses: actions\/upload-artifact@[0-9a-f]{40} # v\d/);
	expect(g.indexOf(report!)).toBeGreaterThan(g.indexOf('test:e2e'));
});

test('Scenario: A green run uploads no report', () => {
	const g = gate();
	const withReport = uploadStep(g).filter((s) => /playwright-report|test-results/.test(s));
	expect(withReport).toHaveLength(1);
	expect(withReport[0]).toMatch(/^\s*if: failure\(\)$/m);
	expect(g.replace(withReport[0], '')).not.toMatch(/playwright-report\/|test-results\//);
});

test('Scenario: Runbook names the new check', () => {
	const doc = readFileSync('docs/release.md', 'utf8');
	expect(doc).toMatch(/"context": "checks \/ build-and-test"/);
	expect(doc.replace(/"context": "checks \/ build-and-test"/, '')).toMatch(/checks \/ build-and-test/);
	expect(doc).toContain('PORT=4700');
	expect(doc).not.toContain('ci / ci');
});

const e2eStep = (text: string) => text.match(/^ {6}- (?:name: [^\n]*\n {8})?run: [^\n]*test:e2e[^\n]*$|^ {10}[^\n]*test:e2e[^\n]*$/m)?.[0] ?? '';

test('Scenario: PR and push runs skip nightly tests', () => {
	const step = e2eStep(gate());
	expect(step).toMatch(/--grep-invert @nightly/);
	expect(step.replace('--grep-invert @nightly', '')).not.toMatch(/--grep/);
	expect(gate().match(/--grep/g)).toHaveLength(1);
});

test('Scenario: Nightly runs every e2e test', () => {
	const n = read('nightly.yml');
	expect(n).toMatch(/^ {2}schedule:\n {4}- cron: /m);
	expect(n).toMatch(/- cron: "47 3 \* \* \*"/);
	expect(n).toMatch(/^ {2}workflow_dispatch:/m);
	expect(n.slice(n.indexOf('\njobs:')).match(/^ {2}[\w-]+:$/gm)).toEqual(['  nightly-e2e:']);
	expect(n).toMatch(/^ {4}runs-on: \["self-hosted", ?"homelab-check"\]$/m);
	expect(e2eStep(n)).toMatch(/npm run test:e2e/);
	expect(n).not.toMatch(/--grep/);
});

test('Scenario: A red nightly opens nothing', () => {
	const n = read('nightly.yml');
	expect(n).toMatch(/^permissions:\n {2}contents: read\n/m);
	expect(n.match(/^\s+\w[\w-]*: (read|write|none)$/gm)).toHaveLength(1);
	expect(n).not.toMatch(/\bgh\b|create-pull-request|create-issue|issues:|pull-requests:/);
});

test('Scenario: CI pins the e2e port', () => {
	// the homelab runner instances share one network namespace and take 4173+index; the e2e workers take PORT, PORT + 1, ...
	for (const f of ['gate.yml', 'nightly.yml']) {
		const port = Number(read(f).match(/^ {6}PORT: "(\d+)"$/m)?.[1]);
		expect(port, `${f} sets PORT for its job`).toBe(4700);
	}
});

test('Scenario: A failed nightly uploads the report and traces', () => {
	const n = read('nightly.yml');
	expect(n).toMatch(/npm run test:e2e -- --reporter=list,html/);
	const report = uploadStep(n).find((s) => s.includes('playwright-report/'));
	expect(report).toBeDefined();
	expect(report).toMatch(/if: failure\(\)/);
	expect(report).toMatch(/test-results\//);
	expect(report).toMatch(/uses: actions\/upload-artifact@[0-9a-f]{40} # v\d/);
	expect(n.indexOf(report!)).toBeGreaterThan(n.indexOf('test:e2e'));
});
