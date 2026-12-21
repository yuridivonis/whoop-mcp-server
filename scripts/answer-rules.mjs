/**
 * Rules every tool answer must satisfy, whatever the data: well-formed tables, no value
 * that is a bug in disguise, dates in order. Shared by the tests and the live check, so a
 * rule learnt from one applies to both. Plain JavaScript on purpose: the live check runs
 * without a build step.
 */

/** The strings a cell must never be: each one is a bug leaking through the formatting. */
export const FORBIDDEN_CELLS = ['NaN', 'undefined', 'null', 'N/A', 'Invalid Date', 'Infinity', '-Infinity'];

const MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };

/** A table line's cells as Markdown reads them: every pipe starts a new cell, unless it's escaped. */
function cells(line) {
	return line.trimEnd().slice(1, -1).split(/(?<!\\)\|/).map(cell => cell.trim());
}

/**
 * The tables in an answer, whether or not Markdown would show them: header cells, how many
 * columns the separator line under it has (0 when that line isn't a separator), and rows of
 * cells.
 */
export function tables(text) {
	const found = [];
	const lines = text.split('\n');
	for (let i = 0; i < lines.length; i++) {
		if (!lines[i].startsWith('| ')) continue;
		let end = i + 1;
		while (lines[end]?.startsWith('|')) end++;
		const [header, separator = '', ...rows] = lines.slice(i, end);
		const separators = /^\|(?: *:?-+:? *\|)+ *$/.test(separator) ? cells(separator).length : 0;
		found.push({ header: cells(header), separators, rows: rows.map(cells), line: i + 1 });
		i = end - 1;
	}
	return found;
}

const DAYS_IN_YEAR = 366;
/** The most days between a table's first and last row: a period of 90 days, a day more at either end (tomorrow's, or one dated in UTC), and the leap day. */
const LONGEST_SPAN = 92;

/** "Thu, Oct 1" (with any suffix such as "(UTC)" or "(day in progress)") as its day in a leap year, or null: the answers don't name the year. */
function dayOfYear(cell) {
	const match = /^\w{3}, (\w{3}) (\d{1,2})/.exec(cell);
	return match && match[1] in MONTHS ? (Date.UTC(2024, MONTHS[match[1]], Number(match[2])) - Date.UTC(2024, 0, 1)) / 86_400_000 : null;
}

/**
 * Everything wrong with an answer, as messages; an empty list means it passes. `text` is
 * one tool's Markdown answer.
 */
export function problems(text) {
	const found = [];
	if (!text || !text.trim()) return ['empty answer'];
	for (const bad of FORBIDDEN_CELLS) {
		// As a whole cell or a whole token, so "N/A" in prose counts and "Nana" doesn't.
		const token = new RegExp(`(^|[\\s|(])${bad.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}(?=$|[\\s|)%,.])`, 'm');
		if (token.test(text)) found.push(`contains "${bad}"`);
	}
	if (/(^|[\s|(])-0(\.0+)?(?=$|[\s|)%,°]|\.(?!\d))/m.test(text)) found.push('contains a negative zero like "-0" or "-0.0"');
	if (tables(text).some(({ header, rows }) => [header, ...rows].some(row => row.includes('')))) found.push('an empty table cell');
	for (const table of tables(text)) {
		if (table.separators === 0) found.push(`table at line ${table.line}: no separator line under the header`);
		else if (table.separators !== table.header.length) found.push(`table at line ${table.line}: the separator has ${table.separators} columns, the header ${table.header.length}`);
		for (const [n, row] of table.rows.entries()) {
			if (row.length !== table.header.length) found.push(`table at line ${table.line}: row ${n + 1} has ${row.length} cells, the header ${table.header.length}`);
		}
		// Dates descend within a table (allowing the same day twice: two workouts, a night and a nap).
		const days = table.rows.map(row => dayOfYear(row[0])).filter(value => value !== null);
		let yearsBack = 0;
		for (let i = 1; i < days.length; i++) {
			// The one allowed increase is New Year, once. Either way the table can't span more than the longest
			// period, so December 31 before January 1 is out of order too.
			if (days[i] > days[i - 1]) yearsBack++;
			if (days[0] - days[i] + yearsBack * DAYS_IN_YEAR > LONGEST_SPAN) {
				found.push(`table at line ${table.line}: dates are not newest first (row ${i + 1})`);
				break;
			}
		}
	}
	// A legend or sentence glued to a table becomes a table row in Markdown.
	const lines = text.split('\n');
	for (let i = 1; i < lines.length; i++) {
		if (lines[i - 1].startsWith('| ') && lines[i].trim() && !lines[i].startsWith('|') && !lines[i].startsWith('#')) {
			found.push(`line ${i + 1} follows a table without a blank line`);
		}
	}
	return found;
}
