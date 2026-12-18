import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';

mock.module('./constants', {
  cache: true,
  exports: {
    TOGGLE_ON_OFF: 'TOGGLE_ON_OFF',
    TOGGLE_AOI_ON_OFF: 'TOGGLE_AOI_ON_OFF',
    UPDATE_AOI_COORDINATES: 'UPDATE_AOI_COORDINATES',
    TOGGLE_AOI_SELECTED_ON_OFF: 'TOGGLE_AOI_SELECTED_ON_OFF',
    TOGGLE_REQUEST_IN_PROGRESS: 'TOGGLE_REQUEST_IN_PROGRESS',
    TOGGLE_MODAL_OPEN: 'TOGGLE_MODAL_OPEN',
    UPDATE_CHARTING_DATE_SELECTION: 'UPDATE_CHARTING_DATE_SELECTION',
    UPDATE_START_DATE: 'UPDATE_START_DATE',
    UPDATE_END_DATE: 'UPDATE_END_DATE',
    UPDATE_ACTIVE_CHART: 'UPDATE_ACTIVE_CHART',
  },
});

const {
  toggleChartingModeOnOff,
  toggleChartingAOIOnOff,
  updateRequestInProgressAction,
  updateModalOpenAction,
  toggleAOISelected,
  updateChartingDateSelection,
  updateChartingAOICoordinates,
  changeChartingStartDate,
  changeChartingEndDate,
  updateActiveChartingLayerAction,
} = require('./actions');

describe('toggleChartingModeOnOff', () => {
  it('dispatches TOGGLE_ON_OFF', () => {
    const dispatch = mock.fn();
    toggleChartingModeOnOff()(dispatch);
    assertCalledWith(dispatch, { type: 'TOGGLE_ON_OFF' });
  });

  it('dispatches exactly once', () => {
    const dispatch = mock.fn();
    toggleChartingModeOnOff()(dispatch);
    assert.equal(dispatch.mock.callCount(), 1);
  });
});

describe('toggleChartingAOIOnOff', () => {
  it('dispatches TOGGLE_AOI_ON_OFF', () => {
    const dispatch = mock.fn();
    toggleChartingAOIOnOff()(dispatch);
    assertCalledWith(dispatch, { type: 'TOGGLE_AOI_ON_OFF' });
  });

  it('dispatches exactly once', () => {
    const dispatch = mock.fn();
    toggleChartingAOIOnOff()(dispatch);
    assert.equal(dispatch.mock.callCount(), 1);
  });
});

describe('updateRequestInProgressAction', () => {
  it('dispatches TOGGLE_REQUEST_IN_PROGRESS with a true status', () => {
    const dispatch = mock.fn();
    updateRequestInProgressAction(true)(dispatch);
    assertCalledWith(dispatch, { type: 'TOGGLE_REQUEST_IN_PROGRESS', status: true });
  });

  it('dispatches TOGGLE_REQUEST_IN_PROGRESS with a false status', () => {
    const dispatch = mock.fn();
    updateRequestInProgressAction(false)(dispatch);
    assertCalledWith(dispatch, { type: 'TOGGLE_REQUEST_IN_PROGRESS', status: false });
  });

  it('dispatches exactly once', () => {
    const dispatch = mock.fn();
    updateRequestInProgressAction(true)(dispatch);
    assert.equal(dispatch.mock.callCount(), 1);
  });
});

describe('updateModalOpenAction', () => {
  it('dispatches TOGGLE_MODAL_OPEN with a true status', () => {
    const dispatch = mock.fn();
    updateModalOpenAction(true)(dispatch);
    assertCalledWith(dispatch, { type: 'TOGGLE_MODAL_OPEN', status: true });
  });

  it('dispatches TOGGLE_MODAL_OPEN with a false status', () => {
    const dispatch = mock.fn();
    updateModalOpenAction(false)(dispatch);
    assertCalledWith(dispatch, { type: 'TOGGLE_MODAL_OPEN', status: false });
  });

  it('dispatches exactly once', () => {
    const dispatch = mock.fn();
    updateModalOpenAction(false)(dispatch);
    assert.equal(dispatch.mock.callCount(), 1);
  });
});

describe('toggleAOISelected', () => {
  it('dispatches TOGGLE_AOI_SELECTED_ON_OFF with a provided action', () => {
    const dispatch = mock.fn();
    toggleAOISelected('some-action')(dispatch);
    assertCalledWith(dispatch, { type: 'TOGGLE_AOI_SELECTED_ON_OFF', action: 'some-action' });
  });

  it('dispatches TOGGLE_AOI_SELECTED_ON_OFF with null when no action is provided', () => {
    const dispatch = mock.fn();
    toggleAOISelected()(dispatch);
    assertCalledWith(dispatch, { type: 'TOGGLE_AOI_SELECTED_ON_OFF', action: null });
  });

  it('dispatches TOGGLE_AOI_SELECTED_ON_OFF with an explicit null action', () => {
    const dispatch = mock.fn();
    toggleAOISelected(null)(dispatch);
    assertCalledWith(dispatch, { type: 'TOGGLE_AOI_SELECTED_ON_OFF', action: null });
  });

  it('dispatches exactly once', () => {
    const dispatch = mock.fn();
    toggleAOISelected('some-action')(dispatch);
    assert.equal(dispatch.mock.callCount(), 1);
  });
});

describe('updateChartingDateSelection', () => {
  it('dispatches UPDATE_CHARTING_DATE_SELECTION with the buttonClicked value', () => {
    const dispatch = mock.fn();
    updateChartingDateSelection('start')(dispatch);
    assertCalledWith(dispatch, { type: 'UPDATE_CHARTING_DATE_SELECTION', buttonClicked: 'start' });
  });

  it('dispatches UPDATE_CHARTING_DATE_SELECTION with an alternate buttonClicked value', () => {
    const dispatch = mock.fn();
    updateChartingDateSelection('end')(dispatch);
    assertCalledWith(dispatch, { type: 'UPDATE_CHARTING_DATE_SELECTION', buttonClicked: 'end' });
  });

  it('dispatches exactly once', () => {
    const dispatch = mock.fn();
    updateChartingDateSelection('start')(dispatch);
    assert.equal(dispatch.mock.callCount(), 1);
  });
});

describe('updateChartingAOICoordinates', () => {
  it('dispatches UPDATE_AOI_COORDINATES with the given extent', () => {
    const dispatch = mock.fn();
    const extent = [-180, -90, 180, 90];
    updateChartingAOICoordinates(extent)(dispatch);
    assertCalledWith(dispatch, { type: 'UPDATE_AOI_COORDINATES', extent });
  });

  it('dispatches with an extent of null', () => {
    const dispatch = mock.fn();
    updateChartingAOICoordinates(null)(dispatch);
    assertCalledWith(dispatch, { type: 'UPDATE_AOI_COORDINATES', extent: null });
  });

  it('dispatches exactly once', () => {
    const dispatch = mock.fn();
    updateChartingAOICoordinates([0, 0, 1, 1])(dispatch);
    assert.equal(dispatch.mock.callCount(), 1);
  });
});

describe('changeChartingStartDate', () => {
  it('dispatches UPDATE_START_DATE with the given date', () => {
    const dispatch = mock.fn();
    const date = new Date('2024-01-01');
    changeChartingStartDate(date)(dispatch);
    assertCalledWith(dispatch, { type: 'UPDATE_START_DATE', date });
  });

  it('dispatches UPDATE_START_DATE with a string date', () => {
    const dispatch = mock.fn();
    changeChartingStartDate('2024-01-01')(dispatch);
    assertCalledWith(dispatch, { type: 'UPDATE_START_DATE', date: '2024-01-01' });
  });

  it('dispatches exactly once', () => {
    const dispatch = mock.fn();
    changeChartingStartDate(new Date())(dispatch);
    assert.equal(dispatch.mock.callCount(), 1);
  });
});

describe('changeChartingEndDate', () => {
  it('dispatches UPDATE_END_DATE with the given date', () => {
    const dispatch = mock.fn();
    const date = new Date('2024-12-31');
    changeChartingEndDate(date)(dispatch);
    assertCalledWith(dispatch, { type: 'UPDATE_END_DATE', date });
  });

  it('dispatches UPDATE_END_DATE with a string date', () => {
    const dispatch = mock.fn();
    changeChartingEndDate('2024-12-31')(dispatch);
    assertCalledWith(dispatch, { type: 'UPDATE_END_DATE', date: '2024-12-31' });
  });

  it('dispatches exactly once', () => {
    const dispatch = mock.fn();
    changeChartingEndDate(new Date())(dispatch);
    assert.equal(dispatch.mock.callCount(), 1);
  });
});

describe('updateActiveChartingLayerAction', () => {
  it('dispatches UPDATE_ACTIVE_CHART with the given layerId', () => {
    const dispatch = mock.fn();
    updateActiveChartingLayerAction('layer-123')(dispatch);
    assertCalledWith(dispatch, { type: 'UPDATE_ACTIVE_CHART', layerId: 'layer-123' });
  });

  it('dispatches UPDATE_ACTIVE_CHART with a null layerId', () => {
    const dispatch = mock.fn();
    updateActiveChartingLayerAction(null)(dispatch);
    assertCalledWith(dispatch, { type: 'UPDATE_ACTIVE_CHART', layerId: null });
  });

  it('dispatches exactly once', () => {
    const dispatch = mock.fn();
    updateActiveChartingLayerAction('layer-123')(dispatch);
    assert.equal(dispatch.mock.callCount(), 1);
  });
});
