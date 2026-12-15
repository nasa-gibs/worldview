// Runs the unit tests with Node's test runner and the shared setup in
// test/setup. Arguments are test files or globs plus any `node --test`
// options; with no files, every web/js/**/*.test.js runs.
//
// --coverage runs the tests under c8, which collects V8 coverage from every
// test process, maps it back to the source through Babel's inline source
// maps, and writes the same reports Jest did: coverage/clover.xml,
// coverage/coverage-final.json, coverage/lcov.info, the HTML report in
// coverage/lcov-report/, and a summary table on the console.
//
//   node tasks/util/runUnitTests.js
//   node tasks/util/runUnitTests.js --coverage
//   node tasks/util/runUnitTests.js web/js/util/util.test.js --test-name-pattern=pad
const { spawnSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

const args = process.argv.slice(2)
const coverage = args.includes('--coverage')
const rest = args.filter((arg) => arg !== '--coverage')
const files = rest.filter((arg) => !arg.startsWith('-'))
const options = rest.filter((arg) => arg.startsWith('-'))

// c8's raw V8 data goes to a temporary folder, removed after the run.
const tempDirectory = coverage && fs.mkdtempSync(path.join(os.tmpdir(), 'wv-coverage-'))
const c8 = [
  require.resolve('c8/bin/c8.js'),
  '--reports-dir=coverage',
  `--temp-directory=${tempDirectory}`,
  '--include=web/js/**',
  '--exclude=**/*.test.js',
  '--reporter=clover',
  '--reporter=json',
  '--reporter=lcov',
  '--reporter=text',
  process.execPath,
]

const { status, error } = spawnSync(process.execPath, [
  ...(coverage ? c8 : []),
  '--experimental-test-module-mocks',
  '--disable-warning=ExperimentalWarning',
  '--import', './test/setup/register.mjs',
  '--test',
  ...options,
  ...(files.length ? files : ['web/js/**/*.test.js']),
], { stdio: 'inherit' })

if (tempDirectory) fs.rmSync(tempDirectory, { recursive: true, force: true })
if (error) throw error
process.exit(status ?? 1)
