const { execFileSync } = require('child_process')
const { globSync } = require('glob')
const fs = require('fs')

const tag = process.argv[2]

if (!tag) {
  throw new Error('Please provide a tag to run the test.')
}

const testFiles = globSync('web/js/**/*.test.js')

const filesContainingTag = testFiles.filter((file) => {
  const fileContent = fs.readFileSync(file, 'utf8')
  return fileContent.includes(`[${tag}]`)
})

if (filesContainingTag.length === 0) {
  throw new Error(`No tests found with tag '${tag}'.`)
}

try {
  const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  execFileSync(process.execPath, [
    'tasks/util/runUnitTests.js',
    ...filesContainingTag,
    `--test-name-pattern=\\[${escapedTag}\\]`,
  ], { stdio: 'inherit' })
} catch (error) {
  throw new Error(error.status)
}

// npm run test:unit:tag -- alert-initial-state
