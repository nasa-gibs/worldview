const { execFileSync } = require('child_process')
const path = require('path')

const directory = process.argv[2]

if (!directory) {
  throw new Error('Please provide a directory to run the tests.')
}

try {
  const testDirectory = path.join('web', 'js', 'modules', directory).replace(/\\/g, '/')
  execFileSync(process.execPath, [
    'tasks/util/runUnitTests.js',
    `${testDirectory}/**/*.test.js`,
  ], { stdio: 'inherit' })
} catch (error) {
  throw new Error(error.status)
}

// npm run test:batch:directory -- animation
