import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const SCRIPT = fileURLToPath(new URL('../scripts/check-whoop-openapi.mjs', import.meta.url));
const TYPES = fileURLToPath(new URL('../packages/whoop-client/src/types.ts', import.meta.url));

// WHOOP's schema names and the type each one matches, so the fixture below mirrors the client's types exactly.
const MAP: Record<string, string> = {
	Cycle: 'WhoopCycle', CycleScore: 'WhoopCycle.score', Recovery: 'WhoopRecovery', RecoveryScore: 'WhoopRecovery.score',
	Sleep: 'WhoopSleep', SleepScore: 'WhoopSleep.score', SleepStageSummary: 'WhoopSleep.score.stage_summary', SleepNeeded: 'WhoopSleep.score.sleep_needed',
	WorkoutV2: 'WhoopWorkout', WorkoutScore: 'WhoopWorkout.score', ZoneDurations: 'WhoopWorkout.score.zone_durations',
	UserBasicProfile: 'WhoopProfile', UserBodyMeasurement: 'WhoopBodyMeasurement',
	PaginatedCycleResponse: 'WhoopPage', PaginatedSleepResponse: 'WhoopPage', RecoveryCollection: 'WhoopPage', WorkoutCollection: 'WhoopPage',
};

/** The field names at `path` ("Interface.prop.prop") as types.ts currently declares them. */
function declaredFields(path: string): string[] {
	const source = ts.createSourceFile(TYPES, readFileSync(TYPES, 'utf8'), ts.ScriptTarget.Latest, true);
	const [name, ...nested] = path.split('.');
	let members: readonly ts.TypeElement[] = [];
	ts.forEachChild(source, node => { if (ts.isInterfaceDeclaration(node) && node.name.text === name) members = node.members; });
	for (const step of nested) {
		const member = members.find((m): m is ts.PropertySignature => ts.isPropertySignature(m) && m.name.getText(source) === step);
		members = member?.type && ts.isTypeLiteralNode(member.type) ? member.type.members : [];
	}
	return members.filter(ts.isPropertySignature).map(m => m.name.getText(source));
}

// WHOOP's endpoints with the schema each answers with, and what a page's records are.
const ENDPOINTS: Record<string, string> = {
	'/v2/cycle': 'PaginatedCycleResponse', '/v2/recovery': 'RecoveryCollection', '/v2/activity/sleep': 'PaginatedSleepResponse',
	'/v2/activity/workout': 'WorkoutCollection', '/v2/user/profile/basic': 'UserBasicProfile', '/v2/user/measurement/body': 'UserBodyMeasurement',
};
const RECORDS: Record<string, string> = { PaginatedCycleResponse: 'Cycle', RecoveryCollection: 'Recovery', PaginatedSleepResponse: 'Sleep', WorkoutCollection: 'WorkoutV2' };

const ref = (schema: string) => ({ $ref: `#/components/schemas/${schema}` });

type Spec = { paths: Record<string, object>; components: { schemas: Record<string, { properties: Record<string, object> }> } };

/** A spec whose every mapped schema has exactly the client's fields. */
function matchingSpec(): Spec {
	const schemas: Spec['components']['schemas'] = {};
	for (const [schema, path] of Object.entries(MAP)) {
		const fields = declaredFields(path);
		assert.ok(fields.length > 0, `${path} has fields`);
		schemas[schema] = { properties: Object.fromEntries(fields.map(field => [field, { type: 'string' }])) };
	}
	for (const [schema, path] of Object.entries(MAP)) {
		const parent = Object.keys(MAP).find(name => MAP[name] === path.slice(0, path.lastIndexOf('.')));
		if (parent) schemas[parent].properties[path.slice(path.lastIndexOf('.') + 1)] = ref(schema);
	}
	for (const [page, record] of Object.entries(RECORDS)) schemas[page].properties.records = { type: 'array', items: ref(record) };
	const paths = Object.fromEntries(Object.entries(ENDPOINTS).map(([path, schema]) =>
		[path, { get: { responses: { 200: { content: { 'application/json': { schema: ref(schema) } } } } } }]));
	return { paths, components: { schemas } };
}

function run(spec: Spec): { status: number | null; out: string } {
	const file = join(mkdtempSync(join(tmpdir(), 'whoop-spec-')), 'openapi.json');
	writeFileSync(file, JSON.stringify(spec));
	const result = spawnSync(process.execPath, [SCRIPT, file], { encoding: 'utf8' });
	return { status: result.status, out: result.stdout + result.stderr };
}

describe('the WHOOP OpenAPI drift check', () => {
	it('passes when every schema has exactly the fields the client declares', () => {
		const { status, out } = run(matchingSpec());
		assert.equal(status, 0, out);
		assert.match(out, /OK: 17 WHOOP schemas match/);
	});

	it('fails, naming each difference, when WHOOP adds a field, drops one, or drops a whole schema', () => {
		const spec = matchingSpec();
		spec.components.schemas.Recovery.properties.new_metric = { type: 'number' };
		delete spec.components.schemas.SleepStageSummary.properties.disturbance_count;
		delete spec.components.schemas.UserBodyMeasurement;
		delete spec.components.schemas.WorkoutCollection.properties.next_token;
		const { status, out } = run(spec);
		assert.equal(status, 1);
		assert.match(out, /DRIFT Recovery\.new_metric: WHOOP sends it, WhoopRecovery lacks it/);
		assert.match(out, /DRIFT WhoopSleep\.score\.stage_summary\.disturbance_count: declared, but not in WHOOP's SleepStageSummary/);
		assert.match(out, /DRIFT UserBodyMeasurement: no longer in WHOOP's spec/);
		assert.match(out, /DRIFT WhoopPage\.next_token: declared, but not in WHOOP's WorkoutCollection/, 'without it, the client stops after one page');
		assert.match(out, /4 difference\(s\)/);
	});

	it('reads every part of a schema that extends another', () => {
		const spec = matchingSpec();
		spec.components.schemas.Recovery.properties.score = { allOf: [ref('RecoveryScore'), { properties: { readiness: { type: 'number' } } }] };
		const { status, out } = run(spec);
		assert.equal(status, 1);
		assert.match(out, /DRIFT RecoveryScore\.readiness: WHOOP sends it, WhoopRecovery\.score lacks it/);
		assert.match(out, /1 difference\(s\)/);
	});

	it('keeps the inherited fields of an object that an extension only refines', () => {
		const spec = matchingSpec();
		const base = spec.components.schemas.Recovery;
		spec.components.schemas.RecoveryBase = base;
		spec.components.schemas.Recovery = { allOf: [ref('RecoveryBase'), { properties: { score: { properties: { hrv_rmssd_milli: { minimum: 0 } } } } }] } as never;
		const { status, out } = run(spec);
		assert.equal(status, 0, out);
	});

	it('follows the endpoints, so a replaced schema is noticed while the old one is still in the spec', () => {
		const spec = matchingSpec();
		const { strain: _, ...score } = spec.components.schemas.WorkoutScore.properties;
		spec.components.schemas.WorkoutScoreV3 = { properties: { ...score, load: { type: 'number' } } };
		spec.components.schemas.WorkoutV3 = { properties: { ...spec.components.schemas.WorkoutV2.properties, score: ref('WorkoutScoreV3') } };
		spec.components.schemas.WorkoutCollection.properties.records = { type: 'array', items: ref('WorkoutV3') };
		delete spec.paths['/v2/cycle'];
		const { status, out } = run(spec);
		assert.equal(status, 1);
		assert.match(out, /DRIFT WorkoutScoreV3\.load: WHOOP sends it, WhoopWorkout\.score lacks it/);
		assert.match(out, /DRIFT WhoopWorkout\.score\.strain: declared, but not in WHOOP's WorkoutScoreV3/);
		assert.match(out, /DRIFT GET \/v2\/cycle: no longer in WHOOP's spec/);
		assert.match(out, /3 difference\(s\)/);
	});
});
