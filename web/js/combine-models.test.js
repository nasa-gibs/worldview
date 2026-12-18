import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';

mock.module('./util/util', {
  cache: true,
  exports: {
    events: 'mockEvents',
  },
});
mock.module('./map/model', { cache: true, exports: { default: mock.fn(() => 'mockMapModel') } });

const { default: combineModels } = require('./combine-models');
const mapModel = require('./map/model');

describe('combineModels', () => {
  const config = { foo: 'bar' };

  it('returns a models object', () => {
    const models = combineModels(config);
    assert.notEqual(models, undefined);
  });

  it('includes wv.events from util', () => {
    const models = combineModels(config);
    assert.equal(models.wv.events, 'mockEvents');
  });

  it('includes map model', () => {
    const models = combineModels(config);
    assert.equal(models.map, 'mockMapModel');
  });

  it('calls mapModel with models and config', () => {
    combineModels(config);
    assertCalledWith(mapModel, match.objectContaining({ wv: { events: 'mockEvents' } }), config);
  });

  it('passes models reference containing wv to mapModel', () => {
    combineModels(config);
    assert.deepEqual(mapModel.mock.calls[0].arguments[0].wv, { events: 'mockEvents' });
  });

  it('passes config to mapModel', () => {
    combineModels(config);
    assert.equal(mapModel.mock.calls[0].arguments[1], config);
  });
});
