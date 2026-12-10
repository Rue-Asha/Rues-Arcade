import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { connect } from 'node:net';
import { dirname, join, resolve } from 'node:path';

export const workerPort = (base: number, workerIndex: number): number => base + workerIndex;

export const workerDb = (dir: string, port: number): string => join(dir, `${port}.db`);

export function removeStaleDb(db: string): void {
	mkdirSync(dirname(db), { recursive: true });
	for (const suffix of ['', '-wal', '-shm']) rmSync(db + suffix, { force: true });
}

export function assertPortFree(port: number): Promise<void> {
	return new Promise((done, fail) => {
		const socket = connect({ port, host: 'localhost' });
		socket.once('connect', () => {
			socket.destroy();
			fail(new Error(`port ${port} is already taken, refusing to test against a foreign server`));
		});
		socket.once('error', () => done());
	});
}

// adapter-node assumes https unless a proxy says otherwise; PROTOCOL_HEADER lets the e2e requests play the proxy
export function serverEnv(port: number, db: string): Record<string, string> {
	return { PORT: String(port), DATABASE_PATH: resolve(db), PROTOCOL_HEADER: 'x-forwarded-proto' };
}

export async function waitForHealthy(
	url: string,
	{ timeoutMs, intervalMs, output, exited, ready }: { timeoutMs: number; intervalMs: number; output: () => string; exited?: () => boolean; ready?: () => boolean }
): Promise<void> {
	const deadline = new Date().getTime() + timeoutMs;
	while (new Date().getTime() < deadline) {
		if (exited?.()) break;
		try {
			// ready: the answer must come from our own child, which prints its listening line (a child that lost the port never does)
			if ((await fetch(url)).status === 200 && !exited?.() && (ready?.() ?? true)) return;
		} catch {
			// not listening yet
		}
		await new Promise((done) => setTimeout(done, intervalMs));
	}
	throw new Error(`server at ${url} did not answer 200 within ${timeoutMs} ms\n${output()}`);
}

export function startServer(port: number, db: string, appDir?: string): { proc: ChildProcess; output: () => string } {
	const proc = spawn('node', ['build'], { cwd: appDir, env: { ...process.env, ...serverEnv(port, db) } });
	let out = '';
	proc.stdout?.on('data', (chunk) => (out += chunk));
	proc.stderr?.on('data', (chunk) => (out += chunk));
	return { proc, output: () => out };
}
