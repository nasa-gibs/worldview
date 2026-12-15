import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mapLocationToEmbedState } from './util';

const visibleLayer = { id: 'layer-a', visible: true, group: 'overlays' };
const hiddenLayer = { id: 'layer-b', visible: false, group: 'overlays' };
const referenceLayer = { id: 'layer-ref', visible: true, group: 'overlays' };

const baseStateFromLocation = {
  embed: { isEmbedModeActive: false },
  layers: {
    active: {
      layers: [visibleLayer, hiddenLayer],
      overlayGroups: [],
    },
    activeB: {
      layers: [visibleLayer, hiddenLayer],
      overlayGroups: [],
    },
  },
};

describe('mapLocationToEmbedState', () => {
  test('returns stateFromLocation unchanged when em parameter is not "true" [embed-util-no-em]', () => {
    const result = mapLocationToEmbedState({}, baseStateFromLocation);
    assert.equal(result, baseStateFromLocation);
  });

  test('returns stateFromLocation unchanged when em is absent [embed-util-em-absent]', () => {
    const result = mapLocationToEmbedState({ em: undefined }, baseStateFromLocation);
    assert.equal(result, baseStateFromLocation);
  });

  test('returns stateFromLocation unchanged when em is "false" [embed-util-em-false]', () => {
    const result = mapLocationToEmbedState({ em: 'false' }, baseStateFromLocation);
    assert.equal(result, baseStateFromLocation);
  });

  test('sets isEmbedModeActive to true when em is "true" [embed-util-em-true]', () => {
    const result = mapLocationToEmbedState({ em: 'true' }, baseStateFromLocation);
    assert.equal(result.embed.isEmbedModeActive, true);
  });

  test('does not mutate the original stateFromLocation [embed-util-no-mutation]', () => {
    mapLocationToEmbedState({ em: 'true' }, baseStateFromLocation);
    assert.equal(baseStateFromLocation.embed.isEmbedModeActive, false);
  });

  test('filters out invisible layers from active when em is "true" [embed-util-filters-active-invisible]', () => {
    const result = mapLocationToEmbedState({ em: 'true' }, baseStateFromLocation);
    assert.equal(result.layers.active.layers.every((l) => l.visible), true);
  });

  test('filters out invisible layers from activeB when em is "true" [embed-util-filters-activeb-invisible]', () => {
    const result = mapLocationToEmbedState({ em: 'true' }, baseStateFromLocation);
    assert.equal(result.layers.activeB.layers.every((l) => l.visible), true);
  });

  test('hidden layer is excluded from active.layers [embed-util-hidden-excluded-active]', () => {
    const result = mapLocationToEmbedState({ em: 'true' }, baseStateFromLocation);
    const ids = result.layers.active.layers.map((l) => l.id);
    assert.ok(!ids.includes(hiddenLayer.id));
  });

  test('hidden layer is excluded from activeB.layers [embed-util-hidden-excluded-activeb]', () => {
    const result = mapLocationToEmbedState({ em: 'true' }, baseStateFromLocation);
    const ids = result.layers.activeB.layers.map((l) => l.id);
    assert.ok(!ids.includes(hiddenLayer.id));
  });

  test('visible layer is retained in active.layers [embed-util-visible-retained-active]', () => {
    const result = mapLocationToEmbedState({ em: 'true' }, baseStateFromLocation);
    const ids = result.layers.active.layers.map((l) => l.id);
    assert.ok(ids.includes(visibleLayer.id));
  });

  test('visible layer is retained in activeB.layers [embed-util-visible-retained-activeb]', () => {
    const result = mapLocationToEmbedState({ em: 'true' }, baseStateFromLocation);
    const ids = result.layers.activeB.layers.map((l) => l.id);
    assert.ok(ids.includes(visibleLayer.id));
  });

  test('Reference overlay group is removed from active.overlayGroups [embed-util-reference-removed-active]', () => {
    const stateWithReference = {
      ...baseStateFromLocation,
      layers: {
        active: {
          layers: [visibleLayer, referenceLayer],
          overlayGroups: [
            { groupName: 'Reference', layers: [referenceLayer] },
            { groupName: 'Overlays', layers: [visibleLayer] },
          ],
        },
        activeB: {
          layers: [visibleLayer],
          overlayGroups: [
            { groupName: 'Overlays', layers: [visibleLayer] },
          ],
        },
      },
    };
    const result = mapLocationToEmbedState({ em: 'true' }, stateWithReference);
    const groupNames = result.layers.active.overlayGroups.map((g) => g.groupName);
    assert.ok(!groupNames.includes('Reference'));
  });

  test('Reference overlay group is removed from activeB.overlayGroups [embed-util-reference-removed-activeb]', () => {
    const stateWithReference = {
      ...baseStateFromLocation,
      layers: {
        active: {
          layers: [visibleLayer],
          overlayGroups: [{ groupName: 'Overlays', layers: [visibleLayer] }],
        },
        activeB: {
          layers: [visibleLayer, referenceLayer],
          overlayGroups: [
            { groupName: 'Reference', layers: [referenceLayer] },
            { groupName: 'Overlays', layers: [visibleLayer] },
          ],
        },
      },
    };
    const result = mapLocationToEmbedState({ em: 'true' }, stateWithReference);
    const groupNames = result.layers.activeB.overlayGroups.map((g) => g.groupName);
    assert.ok(!groupNames.includes('Reference'));
  });

  test('result layers object is a deep clone, not the original [embed-util-deep-clone]', () => {
    const result = mapLocationToEmbedState({ em: 'true' }, baseStateFromLocation);
    assert.notEqual(result.layers, baseStateFromLocation.layers);
    assert.notEqual(result.layers.active, baseStateFromLocation.layers.active);
  });

  test('returns a new object reference when em is "true" [embed-util-new-reference]', () => {
    const result = mapLocationToEmbedState({ em: 'true' }, baseStateFromLocation);
    assert.notEqual(result, baseStateFromLocation);
  });

  test('handles empty active layers array when em is "true" [embed-util-empty-active]', () => {
    const emptyState = {
      ...baseStateFromLocation,
      layers: {
        active: { layers: [], overlayGroups: [] },
        activeB: { layers: [], overlayGroups: [] },
      },
    };
    const result = mapLocationToEmbedState({ em: 'true' }, emptyState);
    assert.deepEqual(result.layers.active.layers, []);
    assert.deepEqual(result.layers.activeB.layers, []);
    assert.equal(result.embed.isEmbedModeActive, true);
  });

  test('preserves other stateFromLocation properties when em is "true" [embed-util-preserves-other-state]', () => {
    const stateWithExtra = {
      ...baseStateFromLocation,
      date: { selected: new Date('2022-01-01') },
      compare: { active: false },
    };
    const result = mapLocationToEmbedState({ em: 'true' }, stateWithExtra);
    assert.deepEqual(result.date, stateWithExtra.date);
    assert.deepEqual(result.compare, stateWithExtra.compare);
  });

  test('preserves other stateFromLocation properties when em is not "true" [embed-util-preserves-state-no-em]', () => {
    const stateWithExtra = {
      ...baseStateFromLocation,
      date: { selected: new Date('2022-01-01') },
    };
    const result = mapLocationToEmbedState({}, stateWithExtra);
    assert.deepEqual(result.date, stateWithExtra.date);
  });
});
