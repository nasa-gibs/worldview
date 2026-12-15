// Module hooks for running the unit tests under `node --test`.
//
// - Compiles first-party source (web/, test/) with the project's Babel config
//   to CommonJS, the same way webpack/babel see it (JSX, class properties,
//   extensionless imports, named imports from CommonJS packages).
// - Mirrors the webpack aliases and stubs out stylesheet imports.
//
// Compiled output is cached on disk, keyed on the source, the Babel config
// and the Babel version, so repeat runs only recompile changed files.
import Module, { registerHooks } from 'node:module';
import { createHash } from 'node:crypto';
import {
  existsSync, mkdirSync, readFileSync, renameSync, writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { transformSync, version as babelVersion } from '@babel/core';

const root = path.resolve(fileURLToPath(import.meta.url), '../../..');
const configFile = path.join(root, 'babel.config.js');
const cacheDir = path.join(root, 'node_modules/.cache/node-test-babel');
const styleStub = pathToFileURL(path.join(root, 'test/setup/style-stub.js')).href;

const aliases = {
  googleTagManager: pathToFileURL(path.join(root, 'web/js/components/util/google-tag-manager.js')).href,
  // The package's `require` export is a UMD bundle with its own copy of ol;
  // use the ESM source so it shares the same ol instance as the app.
  'ol-mapbox-style': pathToFileURL(path.join(root, 'node_modules/ol-mapbox-style/src/index.js')).href,
  // The package says "type": "module" but its `main` is a UMD bundle, which
  // then loads as an ES module that exports nothing. Use its ESM build, as
  // webpack does.
  'canvas-size': pathToFileURL(path.join(root, 'node_modules/canvas-size/dist/canvas-size.esm.js')).href,
};

const compiledDirs = ['web', 'test'].map((dir) => pathToFileURL(path.join(root, dir)).href + '/');
const configHash = createHash('sha1')
  .update(babelVersion)
  .update(readFileSync(configFile))
  .update(readFileSync(fileURLToPath(import.meta.url)))
  .digest('hex');

mkdirSync(cacheDir, { recursive: true });

function shouldCompile (url) {
  return /\.jsx?$/.test(url) &&
    compiledDirs.some((dir) => url.startsWith(dir)) &&
    !url.includes('/node_modules/');
}

function compile (filename, source) {
  const key = createHash('sha1').update(configHash).update(filename).update(source).digest('hex');
  const cached = path.join(cacheDir, `${key}.js`);
  if (existsSync(cached)) return readFileSync(cached, 'utf8');
  const { code } = transformSync(source, {
    filename,
    configFile,
    sourceMaps: 'inline',
    caller: {
      name: 'node-test',
      supportsStaticESM: false,
      supportsDynamicImport: false,
    },
  });
  // Test files run in parallel processes: write-then-rename so no process
  // ever reads a half-written entry.
  const temp = `${cached}.${process.pid}.tmp`;
  writeFileSync(temp, code);
  renameSync(temp, cached);
  return code;
}

// node:test's module mocking resolves require() calls with the CommonJS
// resolver it captured when it loaded, which skips the resolve hook below.
// Teach that resolver the aliases too; register.mjs loads this file before
// node:test so the patched function is the one captured.
const aliasPaths = Object.fromEntries(Object.entries(aliases).map(([name, url]) => [name, fileURLToPath(url)]));
const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function resolveWithAliases (request, ...rest) {
  if (Object.hasOwn(aliasPaths, request)) return aliasPaths[request];
  return resolveFilename.call(this, request, ...rest);
};

const isStylesheet = (specifier) => /\.(css|less|scss|sass)$/.test(specifier);

registerHooks({
  resolve (specifier, context, nextResolve) {
    if (Object.hasOwn(aliases, specifier)) {
      return { url: aliases[specifier], format: 'module', shortCircuit: true };
    }
    if (isStylesheet(specifier)) {
      return { url: styleStub, format: 'commonjs', shortCircuit: true };
    }
    // First-party files are compiled to CommonJS, so anything resolved on
    // their behalf (mock.module() uses the ESM resolver) must pick the same
    // `require` build of dual-format packages that require() will load.
    if (context.parentURL && shouldCompile(context.parentURL) && context.conditions?.includes('import')) {
      context = {
        ...context,
        conditions: context.conditions.map((condition) => (condition === 'import' ? 'require' : condition)),
      };
    }
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      // ESM resolution (used by import() and mock.module()) needs exact
      // file names; accept the extensionless and directory-index forms
      // that webpack and require() allow.
      const retryable = error.code === 'ERR_MODULE_NOT_FOUND' || error.code === 'ERR_UNSUPPORTED_DIR_IMPORT';
      if (!retryable || /\.[cm]?jsx?$|\.json$/.test(specifier)) throw error;
      for (const suffix of ['.js', '.jsx', '.json', '/index.js']) {
        try {
          return nextResolve(specifier + suffix, context);
        } catch {
          // try the next candidate
        }
      }
      throw error;
    }
  },
  load (url, context, nextLoad) {
    // Reached when require() resolved a real stylesheet without the resolve
    // hook (see above).
    if (isStylesheet(url) && url !== styleStub) {
      return { format: 'commonjs', source: readFileSync(fileURLToPath(styleStub), 'utf8'), shortCircuit: true };
    }
    if (!shouldCompile(url)) return nextLoad(url, context);
    const filename = fileURLToPath(url);
    const source = readFileSync(filename, 'utf8');
    return {
      format: 'commonjs',
      source: compile(filename, source),
      shortCircuit: true,
    };
  },
});
