/* eslint-disable react/jsx-props-no-spreading */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { render } from '@testing-library/react';
import Pick from './pick';

describe('Pick', () => {
  const defaultProps = {
    color: '#ff0000',
    height: 60,
    max: 100,
    path: 'M0,0 L10,10',
    position: 50,
    width: 20,
    yOffset: 30,
  };

  it('renders correctly without text prop', () => {
    const { container } = render(
      <svg>
        <Pick {...defaultProps} />
      </svg>,
    );

    const groupElement = container.querySelector('g');
    assert.notEqual(groupElement, undefined);
    assert.equal(groupElement.getAttribute('transform'), 'translate(50,30)');

    const pathElement = container.querySelector('path');
    assert.notEqual(pathElement, undefined);
    assert.equal(pathElement.getAttribute('d'), defaultProps.path);
    assert.ok(pathElement.getAttribute('style').includes('visibility: visible'));
    assert.ok(pathElement.getAttribute('style').includes('fill: #ff0000'));

    const textElement = container.querySelector('text');
    assert.equal(textElement, null);
  });

  it('renders text when text prop is provided', () => {
    const { container } = render(
      <svg>
        <Pick {...defaultProps} text="Pick Label" />
      </svg>,
    );

    const textElement = container.querySelector('text');
    assert.notEqual(textElement, undefined);
    assert.equal(textElement.textContent, 'Pick Label');
    assert.ok(textElement.getAttribute('style').includes('visibility: visible'));
  });

  it('applies hidden visibility when position is less than 0', () => {
    const { container } = render(
      <svg>
        <Pick {...defaultProps} position={-5} text="Hidden Label" />
      </svg>,
    );

    const pathElement = container.querySelector('path');
    assert.ok(pathElement.getAttribute('style').includes('visibility: hidden'));

    const textElement = container.querySelector('text');
    assert.ok(textElement.getAttribute('style').includes('visibility: hidden'));
  });

  it('applies hidden visibility when position is greater than max', () => {
    const { container } = render(
      <svg>
        <Pick {...defaultProps} position={150} />
      </svg>,
    );

    const pathElement = container.querySelector('path');
    assert.ok(pathElement.getAttribute('style').includes('visibility: hidden'));
  });

  it('handles rendering with minimal props', () => {
    const minimalProps = {
      height: 100,
      max: 200,
      path: 'M0,0',
      position: 100,
      width: 50,
      yOffset: 10,
    };
    const { container } = render(
      <svg>
        <Pick {...minimalProps} />
      </svg>,
    );

    const pathElement = container.querySelector('path');
    assert.notEqual(pathElement, undefined);
    assert.ok(!pathElement.getAttribute('style').includes('fill:'));
  });
});
