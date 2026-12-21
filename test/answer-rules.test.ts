import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { problems, tables } from '../scripts/answer-rules.mjs';

const CLEAN = `# Recovery Trends (Last 7 Days)

## Daily

| Date | Recovery | HRV (ms) |
|------|----------|----------|
| Sat, Oct 4 | 64% 🟡 | 45.2 |
| Fri, Oct 3 | – | 50.0 |
| Thu, Oct 2 (UTC) | 71% 🟢 | 48.9 |

## Averages (2 of 3 days scored)

Recovery 67.5%, HRV 48.0 ms.

🟢 67–100% green · 🟡 34–66% yellow · 🔴 1–33% red`;

describe('the answer rules', () => {
	it('pass a well-formed answer, and read its tables', () => {
		assert.deepEqual(problems(CLEAN), []);
		const [table] = tables(CLEAN);
		assert.deepEqual(table.header, ['Date', 'Recovery', 'HRV (ms)']);
		assert.equal(table.rows.length, 3);
		assert.equal(table.line, 5);
	});

	it('reject an empty answer', () => {
		assert.deepEqual(problems(''), ['empty answer']);
		assert.deepEqual(problems('  \n'), ['empty answer']);
	});

	it('catch the values a bug leaks through formatting, as cells or words, not inside other words', () => {
		assert.deepEqual(problems('| Date | HRV |\n|---|---|\n| Sat, Oct 4 | NaN |'), ['contains "NaN"']);
		assert.deepEqual(problems('Recovery: undefined%'), ['contains "undefined"']);
		assert.deepEqual(problems('HRV -0 ms'), ['contains a negative zero like "-0" or "-0.0"']);
		assert.deepEqual(problems('Skin temp -0.0 °C'), ['contains a negative zero like "-0" or "-0.0"']);
		assert.deepEqual(problems('- **Skin temperature**: -0.0°C'), ['contains a negative zero like "-0" or "-0.0"'], 'right before a unit');
		assert.deepEqual(problems('Skin temp -0.4 °C, −0.4 °C, a 10-0 week'), [], 'a negative value is not a negative zero; 10-0 is not a zero');
		assert.deepEqual(problems('Steps: N/A today'), ['contains "N/A"']);
		assert.deepEqual(problems('Woke on Invalid Date'), ['contains "Invalid Date"']);
		assert.deepEqual(problems('Nana napped on a null-steps day, then the Infinity Pool run'), ['contains "Infinity"'], 'words containing or joined to a forbidden one are fine');
		assert.deepEqual(problems('Steps: null'), ['contains "null"']);
	});

	it('catch a ragged table, an empty cell, and a legend glued to a table', () => {
		assert.deepEqual(problems('| Date | HRV |\n|---|---|\n| Sat, Oct 4 | 45 | extra |'), ['table at line 1: row 1 has 3 cells, the header 2']);
		assert.deepEqual(problems('| Date | Activity |\n|---|---|\n| Sat, Oct 4 | Track|Field |'), ['table at line 1: row 1 has 3 cells, the header 2'], 'a pipe starts a cell, spaces or not');
		assert.deepEqual(problems('| Date | Activity |\n|---|---|\n| Sat, Oct 4 | Track\\|Field |'), [], 'unless it is escaped');
		assert.deepEqual(problems('| Date | HRV |\n|---|\n| Sat, Oct 4 | 45 |'), ['table at line 1: the separator has 1 columns, the header 2'], 'Markdown would not show it as a table');
		assert.deepEqual(problems('| Date | HRV |\n|---|oops|\n| Sat, Oct 4 | 45 |'), ['table at line 1: no separator line under the header'], 'Markdown would show the pipes');
		assert.deepEqual(problems('| Date | HRV |\n\nNothing else.'), ['table at line 1: no separator line under the header']);
		assert.deepEqual(problems('| Date | HRV |\n|---|---|\n| Sat, Oct 4 |  |'), ['an empty table cell']);
		assert.deepEqual(problems('| Date | Activity |\n|---|---|\n| Sat, Oct 4 | Track\\| |'), [], 'a cell ending in an escaped pipe is not empty');
		assert.deepEqual(problems('| Date | HRV |\n| --- | :---: |\n| Sat, Oct 4 | 45 | extra |'), ['table at line 1: row 1 has 3 cells, the header 2'], 'a separator with spaces makes a table too');
		assert.deepEqual(problems('| Date | HRV |\n|---|---|\n| Sat, Oct 4 | 45 |\n🟢 legend'), ['line 4 follows a table without a blank line']);
		assert.deepEqual(problems('| Date | HRV |\n|---|---|\n| Sat, Oct 4 | 45 |\n\n🟢 legend'), []);
	});

	it('require dates newest first, allowing a repeated day and a year boundary', () => {
		assert.deepEqual(problems('| Date | HRV |\n|---|---|\n| Fri, Oct 3 | 45 |\n| Sat, Oct 4 | 45 |'), ['table at line 1: dates are not newest first (row 2)']);
		assert.deepEqual(problems('| Date | HRV |\n|---|---|\n| Sat, Oct 4 | 45 |\n| Sat, Oct 4 | 45 |\n| Fri, Oct 3 | 45 |'), []);
		assert.deepEqual(problems('| Date | HRV |\n|---|---|\n| Thu, Jan 1 | 45 |\n| Wed, Dec 31 | 45 |'), []);
		assert.deepEqual(problems('| Date | HRV |\n|---|---|\n| Sun, Mar 1 | 45 |\n| Tue, Dec 2 | 45 |'), [], 'a 90-day period across the year with January unworn');
		assert.deepEqual(problems('| Date | HRV |\n|---|---|\n| Sun, Mar 1 | 45 |\n| Tue, Jun 2 | 45 |'), ['table at line 1: dates are not newest first (row 2)']);
		assert.deepEqual(problems('| Date | HRV |\n|---|---|\n| Thu, Dec 31 | 45 |\n| Fri, Jan 1 | 45 |'), ['table at line 1: dates are not newest first (row 2)'], 'New Year the wrong way round');
		assert.deepEqual(problems('| Date | HRV |\n|---|---|\n| Fri, Apr 2 (day in progress) | 45 |\n| Sat, Jan 2 | 45 |\n| Fri, Jan 1 (UTC) | 45 |'), [], 'the longest period, with a day more at either end');
		assert.deepEqual(problems('| Date | HRV |\n|---|---|\n| Tue, Mar 31 | 45 |\n| Thu, Oct 1 | 45 |'), ['table at line 1: dates are not newest first (row 2)'], 'six months apart is not a period across the year');
		assert.deepEqual(problems('| Date | HRV |\n|---|---|\n| Fri, Jan 2 | 45 |\n| Wed, Dec 31 | 45 |\n| Thu, Jan 1 | 45 |\n| Tue, Dec 30 | 45 |'), ['table at line 1: dates are not newest first (row 3)'], 'New Year comes once');
		assert.deepEqual(problems('| Date | HRV |\n|---|---|\n| Sat, Oct 4 (day in progress) | 45 |\n| Fri, Oct 3 (UTC) | 45 |'), []);
	});
});
