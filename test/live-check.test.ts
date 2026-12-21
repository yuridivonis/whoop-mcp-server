import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { promisify } from 'node:util';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { WhoopCycle, WhoopRecovery, WhoopSleep, WhoopWorkout } from '@yuridivonis/whoop-client';
import { PASSWORD, startTestServer, type TestServer } from './helpers.js';

const SCRIPT = fileURLToPath(new URL('../scripts/live-check.mjs', import.meta.url));
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** A night in Singapore `daysAgo` days back, with its cycle and recovery, and a morning run. */
function day(daysAgo: number): { cycle: WhoopCycle; sleep: WhoopSleep; recovery: WhoopRecovery; workout: WhoopWorkout } {
	const midnight = Math.floor(Date.now() / DAY) * DAY - daysAgo * DAY;
	const start = new Date(midnight - 9 * HOUR).toISOString(); // 23:00 the evening before, +08:00
	const end = new Date(midnight - 1 * HOUR).toISOString(); // 07:00
	const id = 500 + daysAgo;
	const stages = { total_in_bed_time_milli: 8 * HOUR, total_awake_time_milli: 30 * 60_000, total_no_data_time_milli: 0,
		total_light_sleep_time_milli: 4 * HOUR, total_slow_wave_sleep_time_milli: 1.5 * HOUR, total_rem_sleep_time_milli: 2 * HOUR, sleep_cycle_count: 5, disturbance_count: 3 };
	return {
		cycle: { id, user_id: 1, created_at: start, updated_at: end, start, end: daysAgo === 0 ? null : new Date(midnight + 15 * HOUR).toISOString(), timezone_offset: '+08:00',
			score_state: 'SCORED', score: { strain: 9.5 + daysAgo, kilojoule: 8000 + 100 * daysAgo, average_heart_rate: 62, max_heart_rate: 160 } },
		sleep: { id: `sleep-${id}`, cycle_id: id, user_id: 1, created_at: end, updated_at: end, start, end, timezone_offset: '+08:00', nap: false, score_state: 'SCORED',
			score: { stage_summary: stages, sleep_needed: { baseline_milli: 7.5 * HOUR, need_from_sleep_debt_milli: 20 * 60_000, need_from_recent_strain_milli: 5 * 60_000, need_from_recent_nap_milli: 0 },
				respiratory_rate: 14.2, sleep_performance_percentage: 88, sleep_consistency_percentage: 75, sleep_efficiency_percentage: 93 } },
		recovery: { cycle_id: id, sleep_id: `sleep-${id}`, user_id: 1, created_at: end, updated_at: end, score_state: 'SCORED',
			score: { user_calibrating: false, recovery_score: 40 + daysAgo, resting_heart_rate: 51, hrv_rmssd_milli: 58.4, spo2_percentage: 96.5, skin_temp_celsius: 33.1 } },
		workout: { id: `run-${id}`, v1_id: id, user_id: 1, created_at: end, updated_at: end, start: new Date(midnight).toISOString(), end: new Date(midnight + HOUR).toISOString(),
			timezone_offset: '+08:00', sport_name: 'running', score_state: 'SCORED',
			score: { strain: 10.1, average_heart_rate: 150, max_heart_rate: 178, kilojoule: 2500, percent_recorded: 0.99, distance_meter: 10_000, altitude_gain_meter: 50, altitude_change_meter: 0,
				zone_durations: { zone_zero_milli: 0, zone_one_milli: 5 * 60_000, zone_two_milli: 15 * 60_000, zone_three_milli: 25 * 60_000, zone_four_milli: 10 * 60_000, zone_five_milli: 5 * 60_000 } } },
	};
}

/** Runs the script in its own process (asynchronously: the test server answering it lives in this one). */
async function script(env: Record<string, string>): Promise<{ status: number; out: string }> {
	try {
		const { stdout, stderr } = await promisify(execFile)(process.execPath, [SCRIPT], { encoding: 'utf8', env: { PATH: process.env.PATH, ...env } });
		return { status: 0, out: stdout + stderr };
	} catch (error) {
		const failed = error as { code?: number; stdout?: string; stderr?: string };
		return { status: failed.code ?? -1, out: (failed.stdout ?? '') + (failed.stderr ?? '') };
	}
}

async function run(server: TestServer, env: Record<string, string>): Promise<{ status: number; out: string; report: string }> {
	const report = join(mkdtempSync(join(tmpdir(), 'live-check-')), 'report.md');
	const result = await script({ LIVE_CHECK_URL: server.baseUrl, LIVE_CHECK_PASSWORD: PASSWORD, LIVE_CHECK_REPORT: report, ...env });
	let written = '';
	try { written = readFileSync(report, 'utf8'); } catch { /* not written */ }
	return { ...result, report: written };
}

describe('the live check script', () => {
	let server: TestServer;
	let dbPath: string;

	before(async () => {
		dbPath = join(mkdtempSync(join(tmpdir(), 'live-check-db-')), 'whoop.db');
		server = await startTestServer({ dbPath });
		server.db.saveTokens({ access_token: 'whoop-access', refresh_token: 'whoop-refresh', expires_at: Date.now() + HOUR });
		for (let daysAgo = 0; daysAgo < 40; daysAgo++) {
			const { cycle, sleep, recovery, workout } = day(daysAgo);
			server.whoop.records.cycles.push(cycle);
			server.whoop.records.sleeps.push(sleep);
			server.whoop.records.recoveries.push(recovery);
			if (daysAgo % 3 === 0) server.whoop.records.workouts.push(workout);
		}
	});
	after(() => server.close());

	it('signs in like an MCP app, asks every question, applies the rules, and reports without the answers', async () => {
		const { status, out, report } = await run(server, {});
		assert.equal(status, 0, out);
		assert.match(report, /^## Live check, \d{4}-\d{2}-\d{2}/);
		assert.match(report, /Server version \d+\.\d+\.\d+\./, 'the version from initialize, matching this checkout');
		assert.match(report, /9 of 9 answers received; the rules pass on all of them\./);
		assert.match(report, /All clear\./);
		assert.doesNotMatch(out, /\| (Sun|Mon|Tue|Wed|Thu|Fri|Sat), /, 'no table row from an answer is printed');
		assert.doesNotMatch(out, /58\.4|96\.5|33\.1/, 'no value from an answer is printed');
		assert.equal(out.trim(), report.trim(), 'stdout is the report');
	});

	it('reports a server it cannot sign in to, without the password, and exits 2', async () => {
		const { status, out, report } = await run(server, { LIVE_CHECK_PASSWORD: 'not the password' });
		assert.equal(status, 2, out);
		assert.match(report, /the server could not be asked: sign-in answered \d+ without a code/);
		assert.doesNotMatch(out, /not the password/);
	});

	it('fails when the server is not connected to WHOOP, instead of passing empty answers', async t => {
		const disconnected = await startTestServer();
		t.after(() => disconnected.close());

		const { status, out, report } = await run(disconnected, {});
		assert.equal(status, 1, out);
		assert.equal(report.match(/: the server is not connected to WHOOP$/gm)?.length, 9, 'every question');
		assert.match(report, /0 of 9 answers received/);
		assert.doesNotMatch(report, /All clear/);
	});

	it('names a tool error in its own words, with the HTTP status', async t => {
		const failing = await startTestServer();
		t.after(() => failing.close());
		failing.db.saveTokens({ access_token: 'whoop-access', refresh_token: 'whoop-refresh', expires_at: Date.now() + HOUR });
		failing.whoop.failWith = 503;

		const { status, out, report } = await run(failing, {});
		assert.equal(status, 1, out);
		assert.match(report, /- get_today: the tool answered an error: WHOOP is unavailable \(HTTP 503\)$/m);
		assert.doesNotMatch(out, /Error: |Try again|right now/, "nothing of the server's own text");
	});

	it("keeps WHOOP's own error text out of the report", async t => {
		const refused = await startTestServer();
		t.after(() => refused.close());
		refused.db.saveTokens({ access_token: 'whoop-access', refresh_token: 'whoop-refresh', expires_at: Date.now() - HOUR });
		refused.whoop.refuseClientWith = 401;

		const { status, out, report } = await run(refused, {});
		assert.equal(status, 1, out);
		assert.match(report, /- get_today: the tool answered an error: WHOOP refused the server's app credentials$/m);
		assert.doesNotMatch(out, /invalid_client/, 'the code came from WHOOP');
	});

	it("reports nothing of an error it doesn't know, and follows no redirect", async t => {
		// A stand-in for the server: it signs anyone in, then fails in ways the real one shouldn't.
		let redirectToken = false;
		let redirected = 0;
		const stub = createServer((req, res) => {
			const json = (body: object, status = 200) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
			let body = '';
			req.on('data', chunk => { body += chunk; });
			req.on('end', () => {
				if (req.url === '/register') return json({ client_id: 'c' }, 201);
				if (req.url === '/authorize') return res.writeHead(302, { Location: 'http://localhost:9999/oauth/callback?code=the-code' }).end();
				if (req.url === '/elsewhere') { redirected++; return json({ access_token: 't' }); }
				if (req.url === '/token') return redirectToken ? res.writeHead(307, { Location: '/elsewhere' }).end() : json({ access_token: 't' });
				const { method, params } = JSON.parse(body) as { method: string; params: { name?: string } };
				if (method === 'initialize') return json({ result: { serverInfo: { version: 'recovery 41%' } } });
				if (params.name === 'get_today') return json({ error: { code: -32603, message: 'recovery 42% broke it' } });
				if (params.name === 'get_workouts') return json({ result: { isError: true, content: [{ type: 'text', text: 'Error: recovery 43% (sleep-501) is odd' }] } });
				return json({ result: { isError: true, content: [{ type: 'text', text: "Error: WHOOP refused this server's app credentials (sleep-501 answered 444). Check them." }] } });
			});
		});
		await new Promise<void>(resolve => { stub.listen(0, '127.0.0.1', resolve); });
		t.after(() => stub.close());
		const env = { LIVE_CHECK_URL: `http://127.0.0.1:${(stub.address() as AddressInfo).port}`, LIVE_CHECK_PASSWORD: PASSWORD };

		const { status, out } = await script(env);
		assert.equal(status, 1, out);
		assert.match(out, /- get_today: tools\/call answered a JSON-RPC error \(-32603\)$/m);
		assert.match(out, /- get_workouts \(7 days\): the tool answered an error: one this check doesn't know; the server's log has it$/m);
		assert.match(out, /- get_strain_history \(7 days\): the tool answered an error: WHOOP refused the server's app credentials$/m);
		assert.doesNotMatch(out, /4[123]%|sleep-501|444/, 'a number WHOOP sent is not an HTTP status');

		redirectToken = true;
		const second = await script(env);
		assert.equal(second.status, 2, second.out);
		assert.match(second.out, /token exchange answered 307/);
		assert.equal(redirected, 0, 'the code was not sent on');
	});

	it('compares the same table in both periods when the week has only naps', async t => {
		const napper = await startTestServer();
		t.after(() => napper.close());
		napper.db.saveTokens({ access_token: 'whoop-access', refresh_token: 'whoop-refresh', expires_at: Date.now() + HOUR });
		const older = day(20);
		napper.whoop.records.cycles.push(day(0).cycle, older.cycle);
		napper.whoop.records.recoveries.push(day(0).recovery, older.recovery);
		napper.whoop.records.sleeps.push({ ...day(1).sleep, nap: true }, { ...day(2).sleep, nap: true }, older.sleep);

		const { status, out } = await run(napper, {});
		assert.equal(status, 0, out);
	});

	it("doesn't take a recovery the longer question dates differently for a missing row", async t => {
		// Synced today, scored for a night 31 days back. The 7-day question doesn't find its cycle and dates it
		// today in UTC; the 30-day one finds the cycle once it is within its few days more, outside the period.
		const synced = await startTestServer();
		t.after(() => synced.close());
		synced.db.saveTokens({ access_token: 'whoop-access', refresh_token: 'whoop-refresh', expires_at: Date.now() + HOUR });
		const late = day(31);
		const today = day(0);
		synced.whoop.records.cycles.push(today.cycle, late.cycle);
		synced.whoop.records.sleeps.push(today.sleep, late.sleep);
		synced.whoop.records.recoveries.push(today.recovery, { ...late.recovery, created_at: new Date(Date.now() - 60_000).toISOString() });

		const { status, out } = await run(synced, {});
		assert.equal(status, 0, out);
	});

	it('still notices a row dated in UTC that goes missing from the longer answer', async t => {
		const answers = (days?: number) => `# Workouts\n\n| Date | Start |\n|---|---|\n| Mon, Oct 5 | 08:00 |\n${days === 7 ? '| Sun, Oct 4 (UTC) | 08:00 |\n' : ''}`;
		const stub = createServer((req, res) => {
			const json = (body: object, status = 200) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
			let body = '';
			req.on('data', chunk => { body += chunk; });
			req.on('end', () => {
				if (req.url === '/register') return json({ client_id: 'c' }, 201);
				if (req.url === '/authorize') return res.writeHead(302, { Location: 'http://localhost:9999/oauth/callback?code=the-code' }).end();
				if (req.url === '/token') return json({ access_token: 't' });
				const { method, params } = JSON.parse(body) as { method: string; params: { arguments?: { days?: number } } };
				if (method === 'initialize') return json({ result: { serverInfo: { version: '1.0.0' } } });
				return json({ result: { content: [{ type: 'text', text: answers(params.arguments?.days) }] } });
			});
		});
		await new Promise<void>(resolve => { stub.listen(0, '127.0.0.1', resolve); });
		t.after(() => stub.close());

		const { status, out } = await script({ LIVE_CHECK_URL: `http://127.0.0.1:${(stub.address() as AddressInfo).port}`, LIVE_CHECK_PASSWORD: PASSWORD });
		assert.equal(status, 1, out);
		assert.deepEqual(out.match(/get_\w+ \(30 days\): fewer rows than the 7-day answer/g),
			['get_sleep_analysis', 'get_strain_history', 'get_workouts'].map(tool => `${tool} (30 days): fewer rows than the 7-day answer`), 'all but the recoveries');
	});

	it('refuses to send the password over plain http to another computer', async () => {
		for (const address of ['http://whoop.example.com', 'http://localhost.example.com', 'whoop.example.com']) {
			const { status, out } = await script({ LIVE_CHECK_URL: address, LIVE_CHECK_PASSWORD: PASSWORD });
			assert.equal(status, 2, out);
			assert.match(out, /must be an https:\/\/ address/);
			assert.doesNotMatch(out, new RegExp(PASSWORD));
		}
	});

	it('does nothing without a server to ask', async () => {
		const { status, out } = await script({});
		assert.equal(status, 0);
		assert.match(out, /nothing to check/);
	});
});
