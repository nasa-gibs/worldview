import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { assign as lodashAssign } from 'lodash';
import * as constants from './constants';
import { modalReducer, modalState, modalAboutReducer } from './reducers';
import util from '../../util/util';

describe('main modalReducer', () => {
  test('should return the initial state', () => {
    assert.deepEqual(modalReducer(undefined, {}), modalState);
  });

  test(`${constants.TOGGLE}action type should toggle open value [modal-reducer-toggle]`, () => {
    const modalToggledOpenObj = { isOpen: true };
    assert.deepEqual(modalReducer([], {
      type: constants.TOGGLE,
    }), modalToggledOpenObj);
  });

  test(`${constants.TOGGLE} action type should toggle isOpen from true to false [modal-reducer-toggle-close]`, () => {
    const openState = lodashAssign({}, modalState, { isOpen: true });
    assert.deepEqual(modalReducer(openState, {
      type: constants.TOGGLE,
    }), lodashAssign({}, openState, { isOpen: false }));
  });

  test(
    `${constants.OPEN_BASIC}action type should update various modal props [modal-reducer-open]`,
    () => {
      const basicOpenModalObject = {
        isOpen: true,
        isCustom: false,
        id: util.encodeId(`__BASIC_MODAL__${constants.TEST_HEADER}`),
        headerText: constants.TEST_HEADER,
        bodyText: constants.TEST_BODY,
        customProps: {},
        template: null,
      };
      assert.deepEqual(modalReducer([], {
        type: constants.OPEN_BASIC,
        headerText: constants.TEST_HEADER,
        bodyText: constants.TEST_BODY,
        key: util.encodeId(`__BASIC_MODAL__${constants.TEST_HEADER}`),
      }), basicOpenModalObject);
    },
  );

  test(
    `${constants.OPEN_BASIC} action type should default to empty strings when headerText and bodyText are omitted [modal-reducer-open-basic-defaults]`,
    () => {
      const key = util.encodeId('__BASIC_MODAL__');
      const result = modalReducer(modalState, {
        type: constants.OPEN_BASIC,
        key,
      });
      assert.equal(result.headerText, '');
      assert.equal(result.bodyText, '');
      assert.equal(result.isOpen, true);
      assert.equal(result.isCustom, false);
    },
  );

  test(
    `${constants.OPEN_BASIC} action type should toggle isOpen when same key is already open [modal-reducer-open-basic-same-key]`,
    () => {
      const key = util.encodeId(`__BASIC_MODAL__${constants.TEST_HEADER}`);
      const openState = lodashAssign({}, modalState, { key, isOpen: true });
      const result = modalReducer(openState, {
        type: constants.OPEN_BASIC,
        key,
        headerText: constants.TEST_HEADER,
        bodyText: constants.TEST_BODY,
      });
      assert.equal(result.isOpen, false);
    },
  );

  test(
    `${constants.OPEN_CUSTOM} action type should update various modal props [modal-reducer-open-custom]`,
    () => {
      const customProps = { id: 'tester' };
      const modalCustomObject = lodashAssign({}, modalState, {
        isOpen: true,
        isCustom: true,
        id: constants.TEST_KEY,
        customProps,
        template: null,
      });
      assert.deepEqual(modalReducer(modalState, {
        type: constants.OPEN_CUSTOM,
        key: constants.TEST_KEY,
        customProps,
      }), modalCustomObject);
    },
  );

  test(
    `${constants.OPEN_CUSTOM} action type should default to empty strings when headerText and bodyText are omitted [modal-reducer-open-custom-defaults]`,
    () => {
      const result = modalReducer(modalState, {
        type: constants.OPEN_CUSTOM,
        key: constants.TEST_KEY,
        customProps: {},
      });
      assert.equal(result.headerText, '');
      assert.equal(result.bodyText, '');
    },
  );

  test(
    `${constants.OPEN_CUSTOM} action type should toggle isOpen when same key is already open [modal-reducer-open-custom-same-key]`,
    () => {
      const openState = lodashAssign({}, modalState, { key: constants.TEST_KEY, isOpen: true });
      const result = modalReducer(openState, {
        type: constants.OPEN_CUSTOM,
        key: constants.TEST_KEY,
        customProps: {},
      });
      assert.equal(result.isOpen, false);
    },
  );

  test(
    `${constants.RENDER_TEMPLATE} action type should update various modal props [modal-reducer-render-template]`,
    () => {
      const template = '<html>';
      const modalCustomObject = lodashAssign({}, modalState, {
        id: util.encodeId(constants.TEST_KEY),
        template,
        headerText: constants.TEST_HEADER,
        isOpen: true,
        isCustom: false,
      });
      assert.deepEqual(modalReducer(modalState, {
        type: constants.RENDER_TEMPLATE,
        key: util.encodeId(constants.TEST_KEY),
        headerText: constants.TEST_HEADER,
        template,
      }), modalCustomObject);
    },
  );

  test(
    `${constants.RENDER_TEMPLATE} action type should default headerText to empty string when omitted [modal-reducer-render-template-defaults]`,
    () => {
      const template = '<html>';
      const result = modalReducer(modalState, {
        type: constants.RENDER_TEMPLATE,
        key: util.encodeId(constants.TEST_KEY),
        template,
      });
      assert.equal(result.headerText, '');
      assert.equal(result.bodyText, '');
      assert.equal(result.isCustom, false);
      assert.equal(result.template, template);
    },
  );

  test(
    `${constants.RENDER_TEMPLATE} action type should toggle isOpen when same key is already open [modal-reducer-render-template-same-key]`,
    () => {
      const key = util.encodeId(constants.TEST_KEY);
      const openState = lodashAssign({}, modalState, { key, isOpen: true });
      const result = modalReducer(openState, {
        type: constants.RENDER_TEMPLATE,
        key,
        headerText: constants.TEST_HEADER,
        template: '<html>',
      });
      assert.equal(result.isOpen, false);
    },
  );

  test(
    `${constants.CLOSE} action type should set isOpen to false [modal-reducer-close]`,
    () => {
      const openState = lodashAssign({}, modalState, { isOpen: true });
      assert.deepEqual(modalReducer(openState, {
        type: constants.CLOSE,
      }), lodashAssign({}, openState, { isOpen: false }));
    },
  );

  test('unknown action type should return current state [modal-reducer-default]', () => {
    assert.deepEqual(modalReducer(modalState, { type: 'UNKNOWN_ACTION' }), modalState);
  });
});

describe('modalAboutReducer', () => {
  test('should return the initial state [modal-about-reducer-initial]', () => {
    assert.deepEqual(modalAboutReducer(undefined, {}), { isOpen: false });
  });

  test(`${constants.OPEN_ABOUT} action type should set isOpen to true [modal-about-reducer-open]`, () => {
    assert.deepEqual(
      modalAboutReducer({ isOpen: false }, { type: constants.OPEN_ABOUT }),
      { isOpen: true },
    );
  });

  test(`${constants.CLOSE_ABOUT} action type should set isOpen to false [modal-about-reducer-close]`, () => {
    assert.deepEqual(
      modalAboutReducer({ isOpen: true }, { type: constants.CLOSE_ABOUT }),
      { isOpen: false },
    );
  });

  test('unknown action type should return current state [modal-about-reducer-default]', () => {
    const currentState = { isOpen: true };
    assert.deepEqual(modalAboutReducer(currentState, { type: 'UNKNOWN_ACTION' }), currentState);
  });
});
