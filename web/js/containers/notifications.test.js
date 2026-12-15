import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render } from '@testing-library/react';

const capturedBlocks = [];

mock.module('react-redux', {
  cache: true,
  exports: {
    connect: (mapState, mapDispatch) => {
      capturedMapState = mapState;
      return (Component) => Component;
    },
  },
});
mock.module('../components/notifications/notification-block', {
  cache: true,
  exports: {
    default: (props) => {
      capturedBlocks.push(props);
      return <div data-testid={`block-${props.type}`} />;
    },
  },
});
mock.module('../modules/notifications/util', {
  cache: true,
  exports: {
    getNumberOfTypeNotSeen: mock.fn(() => 2),
  },
});

let capturedMapState;

const Notifications = require('./notifications').default;

const { getNumberOfTypeNotSeen } = require('../modules/notifications/util');

const object = {
  messages: [{ id: 1 }],
  outages: [{ id: 2 }],
  alerts: [{ id: 3 }],
};

beforeEach(() => {
  capturedBlocks.length = 0;
  clearAllMocks();
  getNumberOfTypeNotSeen.mock.mockImplementation(() => 2);
});

describe('Notifications render', () => {
  it('renders only the outage block when there are unseen outages outside kiosk mode', () => {
    const { getByTestId, queryByTestId } = render(
      <Notifications kioskModeEnabled={false} numberOutagesUnseen={3} object={object} />,
    );
    assertInDocument(getByTestId('block-outage'));
    assert.equal(queryByTestId('block-alert'), null);
    assert.equal(queryByTestId('block-message'), null);
    assert.equal(capturedBlocks[0].arr, object.outages);
    assert.equal(capturedBlocks[0].numberNotSeen, 2);
  });

  it('renders all three blocks when no unseen outages', () => {
    const { getByTestId } = render(
      <Notifications kioskModeEnabled={false} numberOutagesUnseen={0} object={object} />,
    );
    assertInDocument(getByTestId('block-outage'));
    assertInDocument(getByTestId('block-alert'));
    assertInDocument(getByTestId('block-message'));
    assertCalledWith(getNumberOfTypeNotSeen, 'outage', object.outages);
    assertCalledWith(getNumberOfTypeNotSeen, 'alert', object.alerts);
    assertCalledWith(getNumberOfTypeNotSeen, 'message', object.messages);
  });

  it('renders all three blocks in kiosk mode even with unseen outages', () => {
    const { getByTestId } = render(
      <Notifications kioskModeEnabled numberOutagesUnseen={3} object={object} />,
    );
    assertInDocument(getByTestId('block-alert'));
    assertInDocument(getByTestId('block-message'));
  });
});

describe('mapStateToProps', () => {
  const makeState = (uiOverrides = {}) => ({
    notifications: { object, numberOutagesUnseen: 5 },
    ui: { eic: null, isKioskModeActive: false, ...uiOverrides },
  });

  it('maps notifications state', () => {
    const result = capturedMapState(makeState());
    assert.equal(result.object, object);
    assert.equal(result.numberOutagesUnseen, 5);
    assert.equal(result.kioskModeEnabled, false);
  });

  it('enables kiosk mode when eic is set', () => {
    assert.equal(capturedMapState(makeState({ eic: 'da' })).kioskModeEnabled, true);
  });

  it('keeps kiosk mode off when eic is an empty string', () => {
    assert.equal(capturedMapState(makeState({ eic: '' })).kioskModeEnabled, false);
  });

  it('enables kiosk mode when isKioskModeActive is true', () => {
    assert.equal(capturedMapState(makeState({ isKioskModeActive: true })).kioskModeEnabled, true);
  });
});
