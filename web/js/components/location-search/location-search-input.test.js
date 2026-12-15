/* eslint-disable react/jsx-props-no-spreading */
/* eslint-disable react/prop-types */
import { describe, test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertDisabled, assertEnabled, assertInDocument, assertNotInDocument } from '#test/dom';
import { clearAllMocks, useFakeTimers } from '#test/mock';
import { render, fireEvent } from '@testing-library/react';

mock.module('../../util/reactAutocomplete', {
  cache: true,
  exports: {
    default: (() => {
      const React = require('react');
      return React.forwardRef(function MockAutocomplete({
        value, items, onChange, onSelect, inputProps, renderItem,
      }, ref) {
        React.useImperativeHandle(ref, () => ({
          focus: mock.fn(),
          setOpen: mock.fn(),
        }));
        return (
          <div>
            <input
              data-testid="autocomplete-input"
              {...inputProps}
              value={value}
              onChange={(e) => onChange(e, e.target.value)}
            />
            {items.map((item) => (
              <div
                key={item.text}
                data-testid="suggestion-item"
                onClick={() => onSelect(item.text, item)}
              >
                {renderItem(item, false)}
              </div>
            ))}
          </div>
        );
      });
    })(),
  },
});
mock.module('reactstrap', {
  cache: true,
  exports: {
    Button: ({ children, onClick, disabled, id, className, style }) => (
      <button
        data-testid={id}
        id={id}
        className={className}
        style={style}
        disabled={disabled}
        onClick={onClick}
      >
        {children}
      </button>
    ),
    UncontrolledTooltip: ({ children }) => <div>{children}</div>,
  },
});
mock.module('@fortawesome/react-fontawesome', {
  cache: true,
  exports: {
    FontAwesomeIcon: ({ icon }) => <span data-testid={`icon-${icon}`} />,
  },
});

const { default: SearchBox } = require('./location-search-input');

const defaultProps = {
  activeAlert: false,
  clearInput: mock.fn(),
  coordinatesPending: [],
  locationSearchMobileModalOpen: false,
  inputValue: '',
  isMobile: false,
  preventInputFocus: true,
  onChange: mock.fn(),
  onCoordinateInputSelect: mock.fn(),
  onSelect: mock.fn(),
  suggestions: [],
};

describe('SearchBox', () => {
  beforeEach(() => {
    clearAllMocks();
    useFakeTimers();
  });

  afterEach(() => {
    mock.timers.reset();
  });

  test('renders autocomplete input', () => {
    const { getByTestId } = render(<SearchBox {...defaultProps} />);
    assertInDocument(getByTestId('autocomplete-input'));
  });

  test('renders desktop placeholder text when not mobile', () => {
    const { getByPlaceholderText } = render(<SearchBox {...defaultProps} />);
    assertInDocument(getByPlaceholderText('Search for places or enter coordinates'));
  });

  test('renders mobile placeholder text when isMobile is true', () => {
    const { getByPlaceholderText } = render(<SearchBox {...defaultProps} isMobile />);
    assertInDocument(getByPlaceholderText('Enter place name or coordinates'));
  });

  test('submit button is disabled when inputValue is empty', () => {
    const { getByTestId } = render(<SearchBox {...defaultProps} />);
    assertDisabled(getByTestId('location-search-submit-button'));
  });

  test('submit button is enabled when inputValue is provided', () => {
    const { getByTestId } = render(<SearchBox {...defaultProps} inputValue="Los Angeles" />);
    assertEnabled(getByTestId('location-search-submit-button'));
  });

  test('does not render clear button when inputValue is empty', () => {
    const { queryByTestId } = render(<SearchBox {...defaultProps} />);
    assertNotInDocument(queryByTestId('location-search-clear-button'));
  });

  test('renders clear button when inputValue is provided', () => {
    const { getByTestId } = render(<SearchBox {...defaultProps} inputValue="test" />);
    assertInDocument(getByTestId('location-search-clear-button'));
  });

  test('calls clearInput when clear button is clicked', () => {
    const clearInput = mock.fn();
    const { getByTestId } = render(
      <SearchBox {...defaultProps} inputValue="test" clearInput={clearInput} />,
    );
    fireEvent.click(getByTestId('location-search-clear-button'));
    assert.equal(clearInput.mock.callCount(), 1);
  });

  test('does not render alert icon when activeAlert is false', () => {
    const { container } = render(<SearchBox {...defaultProps} />);
    assertNotInDocument(container.querySelector('.location-search-input-alert-icon'));
  });

  test('renders alert icon when activeAlert is true', () => {
    const { container } = render(<SearchBox {...defaultProps} activeAlert />);
    assertInDocument(container.querySelector('.location-search-input-alert-icon'));
  });

  test('does not call onCoordinateInputSelect on Enter key when coordinatesPending is empty', () => {
    const onCoordinateInputSelect = mock.fn();
    const { container } = render(
      <SearchBox
        {...defaultProps}
        coordinatesPending={[]}
        onCoordinateInputSelect={onCoordinateInputSelect}
      />,
    );
    const node = container.querySelector('.location-search-input-container');
    node.dispatchEvent(new KeyboardEvent('keydown', { charCode: 13, bubbles: true }));
    assert.equal(onCoordinateInputSelect.mock.callCount(), 0);
  });

  test('calls onCoordinateInputSelect on submit click when coordinatesPending is non-empty', () => {
    const onCoordinateInputSelect = mock.fn();
    const { getByTestId } = render(
      <SearchBox
        {...defaultProps}
        coordinatesPending={[-118.24, 34.05]}
        onCoordinateInputSelect={onCoordinateInputSelect}
        inputValue="34.05, -118.24"
      />,
    );
    fireEvent.click(getByTestId('location-search-submit-button'));
    assert.equal(onCoordinateInputSelect.mock.callCount(), 1);
  });

  test('calls onSelect with first suggestion on submit when no highlighted item and suggestions exist', () => {
    const onSelect = mock.fn();
    const suggestions = [{ text: 'Los Angeles, CA', magicKey: 'key1' }];
    const { getByTestId } = render(
      <SearchBox
        {...defaultProps}
        suggestions={suggestions}
        inputValue="Los Angeles"
        onSelect={onSelect}
      />,
    );
    fireEvent.click(getByTestId('location-search-submit-button'));
    assertCalledWith(onSelect, 'Los Angeles, CA', suggestions[0]);
  });

  test('renders suggestion items from suggestions prop', () => {
    const suggestions = [
      { text: 'Los Angeles, CA', magicKey: 'k1' },
      { text: 'Los Angeles, TX', magicKey: 'k2' },
    ];
    const { getAllByTestId } = render(
      <SearchBox {...defaultProps} suggestions={suggestions} inputValue="Los" />,
    );
    assert.equal(getAllByTestId('suggestion-item').length, 2);
  });
});
