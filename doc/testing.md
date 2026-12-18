
# Testing

Run the entire test suite using `npm test`.

## Linting

To check code against the project's style guides, use `npm run lint`.
Use `npm run lint:scss` or `npm run lint:js` to check SCSS or JS files separately.

## Unit Tests

Unit tests are run with Node's built-in test runner (`node:test`), using `node:assert/strict` for assertions and `node:test` mocks. There is no Jest dependency. Unit tests run as part of the main testing suite, i.e. `npm test`, or on their own with `npm run test:unit`.

The runner is `tasks/util/runUnitTests.js`. It starts Node with `--experimental-test-module-mocks` and `--import ./test/setup/register.mjs`, which:

- compiles first-party code with Babel, so test files `require()` modules after mocking them with `mock.module()`;
- installs a jsdom window (plus `jsdom-worker`, a canvas stub and `requestAnimationFrame`) for each test file;
- clears mocks, timers and rendered React trees between tests.

Shared helpers are imported through the `#test/*` alias in `package.json`, which resolves to `test/helpers/*.js`:

- `#test/assert`: extra assertions such as `assertMatches` (deep equality that, like Jest's `toEqual`, ignores `undefined` properties);
- `#test/dom`: DOM assertions in place of `@testing-library/jest-dom` matchers;
- `#test/mock`: mock helpers (`mockImplementationOnce`, `useFakeTimers`, `esModule`, ...);
- `#test/fetch`: `mockFetch()`, a stand-in for `jest-fetch-mock`.

Arguments are passed to the runner: file paths or globs select test files (the default is `web/js/**/*.test.js`), and options starting with `-` go to `node --test`. For example, `npm run test:unit -- web/js/modules/date/*.test.js --test-name-pattern=reducer`. Snapshot files (`*.test.js.snapshot`) are updated with `npm run test:unit -- <file> --test-update-snapshots`.

To run unit tests individually use the `npm run test:unit:tag` script and provide the unit tag. Ex: `npm run test:unit:tag -- alert-initial-state`. The tags can be found at the end of each test description in square brackets. `'Should return the initial state [alert-initial-state]'`.

To run a batch of unit tests you can use the `npm run test:batch:directory` script and provide the module directory of the tests. This will run each file in the directory provided. Ex: `npm run test:batch:directory -- animation`. This will run the `actions.test.js`, `reducer.test.js` and `util.test.js` test files located in the `modules/animation` directory.

To test against a different time zone, run `npm run test:unit:tz`. _Note:_ This currently doesn't work in Windows.

To view the unit test code coverage, run `npm run test:coverage`. Coverage is collected with [c8](https://github.com/bcoe/c8), printed to the console, and written to `coverage/`: `clover.xml`, `coverage-final.json`, `lcov.info` and an HTML report in `lcov-report/index.html`.
Use `npm run test:unit:coverage` or `npm run test:unit:tz:coverage` to run coverage tests individually.

## End-To-End Tests

The end-to-end tests are integrated into our CI and are required to pass before a submission is accepted. New features should be accompanied by end-to-end tests to cover any new functionality you add.

Run end-to-end tests using `npm run e2e`

To run the end-to-end tests using Firefox in a docker container, create an image using `npm run docker:image`. Run the tests with `npm run docker:ci`. See the [Docker](docker.md) page for more information.

See the [end-to-end testing](e2e_testing.md) page for more information on how to run the end-to-end tests.

## Debug Parameters

| Parameter | Type | Value | Description |
| --------- | ----- | ----- | ----------- |
| `mockEvents` | String | *`20170530`* | Use the static JSON file with event feeds found at mock/events\_data.json-X |
| `mockFutureLayer` | String | *`VIIRS_NOAA20_CorrectedReflectance_TrueColor,5D`*| Pass layer `id` and `futureTime` to be parsed and added to that layer on page load |
| `mockSources` | String | *`20170530`* | Use the static JSON file with sources feeds found at mock/sources\_data.json-X |
| `mockAlerts` | string | *`alert`*, *`message`*, *`outage`*, *`no_types`*, or *`all_types`* | Use a static JSON file by passing the notification type. Local sources can be found at mock/notify_{string}.json |
| `now` | date | *`YYYY-MM-DDThh:mm:ssZ`* | Overrides the current date and time. This can be accessed on `config.initialDate` or `state.date.appNow`. |
| `showError` | boolean | *`true` or `false`* | If any value is specified, an error dialog will be shown on startup. |
| `notificationURL` | string | `https://testing.url.com` | Overrides the domain url param sent along with the notification URL found in the features.json configuration file. |
