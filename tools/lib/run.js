// The list of a test file's tests and its run (shared by every file of tools/ that plays the Sim): no map is built here.
const tests = [];
export const test = (name, fn) => tests.push({ name, fn });

/**
 * Runs the tests (or those whose name carries the word given on the command line) and ends the process. A test may
 * be async: it is waited for (else its checks would run after the process had ended, and it would pass unchecked).
 */
export async function run() {
  let failed = 0;
  const only = process.argv[2]; // (a part of a test's name: only the tests that carry it)
  for (const { name, fn } of tests) {
    if (only && !name.includes(only)) continue;
    try {
      await fn();
      console.log('  ok  ' + name);
    } catch (e) {
      failed++;
      console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0]);
    }
  }
  console.log(failed ? `\n${failed} of ${tests.length} failed` : `\nall ${only ? 'chosen' : tests.length} passed`);
  process.exit(failed ? 1 : 0);
}
