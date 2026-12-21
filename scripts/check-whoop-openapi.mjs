#!/usr/bin/env node
/**
 * Compares WHOOP's published OpenAPI with the WHOOP client's types, and exits 1 when a
 * field appears on one side only: WHOOP added or removed something, or a type is wrong.
 *
 *   node scripts/check-whoop-openapi.mjs            # fetches the live spec
 *   node scripts/check-whoop-openapi.mjs spec.json   # or reads a saved copy
 *
 * Needs the network (or the file) and the repo's TypeScript, so it runs from the weekly
 * live check and by hand, never in the ordinary test run.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const SPEC_URL = 'https://api.prod.whoop.com/developer/doc/openapi.json';
const TYPES = new URL('../packages/whoop-client/src/types.ts', import.meta.url);

// What each endpoint answers, as the client's types declare it: a page of records for the
// four the client reads, one object for the two it only has types for. The comparison follows
// the spec from here, so it covers the schemas WHOOP answers with now, whatever their names.
const PAGES = {
	'/v2/cycle': 'WhoopCycle',
	'/v2/recovery': 'WhoopRecovery',
	'/v2/activity/sleep': 'WhoopSleep',
	'/v2/activity/workout': 'WhoopWorkout',
};
const OBJECTS = {
	'/v2/user/profile/basic': 'WhoopProfile',
	'/v2/user/measurement/body': 'WhoopBodyMeasurement',
};

const ts = createRequire(import.meta.url)('typescript');

/** Property names of every interface in types.ts, nested objects as "Interface.prop.prop". */
function declaredFields() {
	const source = ts.createSourceFile('types.ts', readFileSync(TYPES, 'utf8'), ts.ScriptTarget.Latest, true);
	const fields = new Map();
	const walk = (members, path) => {
		const names = new Set();
		for (const member of members) {
			if (!ts.isPropertySignature(member) || !member.name) continue;
			const name = member.name.getText(source);
			names.add(name);
			if (member.type && ts.isTypeLiteralNode(member.type)) walk(member.type.members, `${path}.${name}`);
		}
		fields.set(path, names);
	};
	ts.forEachChild(source, node => {
		if (ts.isInterfaceDeclaration(node)) walk(node.members, node.name.text);
	});
	return fields;
}

async function spec() {
	const file = process.argv[2];
	if (file) return JSON.parse(readFileSync(file, 'utf8'));
	const response = await fetch(SPEC_URL, { signal: AbortSignal.timeout(60_000) });
	if (!response.ok) throw new Error(`WHOOP's spec answered ${response.status}`);
	return response.json();
}

const { paths = {}, components = {} } = await spec();
const ours = declaredFields();
let compared = 0;
let drift = 0;
function report(difference) {
	console.log(`DRIFT ${difference}`);
	drift++;
}

const referenced = node => node?.$ref?.split('/').pop();

/** The fields of a schema, following references and joining the parts of an allOf; undefined when it has none. */
function properties(node) {
	if (node?.$ref) return properties(components.schemas?.[referenced(node)]);
	const parts = [...(node?.allOf ?? []).map(properties), node?.properties].filter(Boolean);
	if (parts.length === 0) return undefined;
	const joined = {};
	// A field two parts describe has what both say about it, so it's an allOf in turn.
	for (const [field, schema] of parts.flatMap(Object.entries)) joined[field] = field in joined ? { allOf: [joined[field], schema] } : schema;
	return joined;
}

/** The name to report a schema by: its own, the one it extends, or where it was found. */
function nameOf(node, where) {
	return referenced(node) ?? node?.allOf?.map(part => nameOf(part)).find(Boolean) ?? where;
}

/** Compares a schema's fields with the type at `path` in types.ts, then the objects nested in both. */
function compare(node, path, where) {
	compared++;
	const name = nameOf(node, where);
	const theirs = properties(node);
	const mine = ours.get(path);
	if (!theirs) return report(`${name}: no longer in WHOOP's spec`);
	if (!mine) return report(`${path}: not declared in types.ts`);
	for (const field of Object.keys(theirs)) if (!mine.has(field)) report(`${name}.${field}: WHOOP sends it, ${path} lacks it`);
	for (const field of mine) {
		if (!(field in theirs)) report(`${path}.${field}: declared, but not in WHOOP's ${name}`);
		else if (ours.has(`${path}.${field}`)) compare(theirs[field], `${path}.${field}`, `${name}.${field}`);
	}
}

for (const [endpoint, type] of Object.entries({ ...PAGES, ...OBJECTS })) {
	const answer = paths[endpoint]?.get?.responses?.['200']?.content?.['application/json']?.schema;
	if (!answer) { report(`GET ${endpoint}: no longer in WHOOP's spec`); continue; }
	if (!(endpoint in PAGES)) { compare(answer, type, endpoint); continue; }
	// Without next_token the client would stop after one page.
	compare(answer, 'WhoopPage', endpoint);
	const records = properties(answer)?.records;
	if (records) compare(records.items, type, `${nameOf(answer, endpoint)}.records`);
}
console.log(drift === 0 ? `OK: ${compared} WHOOP schemas match the client's types.` : `${drift} difference(s).`);
process.exit(drift === 0 ? 0 : 1);
