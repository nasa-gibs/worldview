/* eslint-disable react/jsx-props-no-spreading */

import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith } from '#test/assert';
import { assertHasAttribute, assertHasTextContent, assertInDocument } from '#test/dom';
import { clearAllMocks } from '#test/mock';
import { render, screen, fireEvent, act } from '@testing-library/react';

mock.module('./tour-box', {
  cache: true,
  exports: {
    default: function MockTourBox({
      index, storyId, title, description, selectTour, className,
    }) {
      return (
        <div
          data-testid={`tour-box-${storyId}`}
          data-index={index}
          data-classname={className}
        >
          <span data-testid={`title-${storyId}`}>{title}</span>
          <span data-testid={`desc-${storyId}`}>{description}</span>
          <button
            type="button"
            data-testid={`select-${storyId}`}
            onClick={() => selectTour({}, {}, index, storyId)}
          >
            Select
          </button>
        </div>
      );
    },
  },
});

const { default: TourBoxes } = require('./tour-boxes');

const makeStories = (...ids) => Object.fromEntries(
  ids.map((id, i) => [id, {
    id,
    title: `Story ${i + 1}`,
    description: `Desc ${i + 1}`,
    type: `type-${i + 1}`,
    backgroundImage: `bg${i + 1}.jpg`,
    backgroundImageHover: `bg${i + 1}-hover.jpg`,
  }]),
);

const defaultProps = {
  stories: makeStories('s1', 's2', 's3'),
  storyOrder: ['s1', 's2', 's3'],
  selectTour: mock.fn(),
};

const renderComponent = (props = {}) => render(
  <TourBoxes {...defaultProps} {...props} />,
);

beforeEach(() => {
  clearAllMocks();
});

describe('TourBoxes', () => {
  describe('container structure', () => {
    it('renders the tour-box-container div', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('.tour-box-container'));
    });

    it('renders the tour-box-row div inside the container', () => {
      const { container } = renderComponent();
      assertInDocument(container.querySelector('.tour-box-row'));
    });
  });

  describe('TourBox rendering', () => {
    it('renders one TourBox per storyOrder entry', () => {
      renderComponent();
      assert.equal(screen.getAllByTestId(/^tour-box-/).length, 3);
    });

    it('renders each story by its storyId', () => {
      renderComponent();
      assertInDocument(screen.getByTestId('tour-box-s1'));
      assertInDocument(screen.getByTestId('tour-box-s2'));
      assertInDocument(screen.getByTestId('tour-box-s3'));
    });

    it('passes the correct index to each TourBox', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('tour-box-s1'), 'data-index', '0');
      assertHasAttribute(screen.getByTestId('tour-box-s2'), 'data-index', '1');
      assertHasAttribute(screen.getByTestId('tour-box-s3'), 'data-index', '2');
    });

    it('passes the story title to each TourBox', () => {
      renderComponent();
      assertHasTextContent(screen.getByTestId('title-s1'), 'Story 1');
      assertHasTextContent(screen.getByTestId('title-s2'), 'Story 2');
    });

    it('passes the story description to each TourBox', () => {
      renderComponent();
      assertHasTextContent(screen.getByTestId('desc-s1'), 'Desc 1');
    });

    it('passes className as "tour-box <story.type>" to each TourBox', () => {
      renderComponent();
      assertHasAttribute(screen.getByTestId('tour-box-s1'), 'data-classname', 'tour-box type-1');
      assertHasAttribute(screen.getByTestId('tour-box-s2'), 'data-classname', 'tour-box type-2');
    });

    it('renders no TourBoxes when storyOrder is empty', () => {
      renderComponent({ storyOrder: [] });
      assert.equal(screen.queryAllByTestId(/^tour-box-/).length, 0);
    });

    it('renders a single TourBox when storyOrder has one entry', () => {
      const stories = makeStories('only');
      renderComponent({ stories, storyOrder: ['only'] });
      assert.equal(screen.getAllByTestId(/^tour-box-/).length, 1);
    });
  });

  describe('selectTour propagation', () => {
    it('calls selectTour when a TourBox fires it', () => {
      const selectTour = mock.fn();
      renderComponent({ selectTour });
      act(() => { fireEvent.click(screen.getByTestId('select-s1')); });
      assert.equal(selectTour.mock.callCount(), 1);
      assertCalledWith(selectTour, {}, {}, 0, 's1');
    });

    it('passes the correct index when the second box is selected', () => {
      const selectTour = mock.fn();
      renderComponent({ selectTour });
      act(() => { fireEvent.click(screen.getByTestId('select-s2')); });
      assertCalledWith(selectTour, {}, {}, 1, 's2');
    });
  });
});
