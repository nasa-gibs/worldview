import { describe, it, test, before, after, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertHasTextContent, assertInDocument, assertNotInDocument } from '#test/dom';
import { act } from 'react';
import renderer from 'react-test-renderer';
import { render, screen } from '@testing-library/react';

// Isolate VectorMetaTooltip so Description-branch tests don't pull in fontawesome/reactstrap
mock.module('./tooltip', {
  cache: true,
  exports: {
    default: function MockVectorMetaTooltip({ id, description }) {
      return <span data-testid="vector-tooltip" data-id={id}>{description}</span>;
    },
  },
});

const { default: VectorMetaTable } = require('./table');

// ─── keep console quiet about react-test-renderer deprecation ────────────────
let consoleErrorSpy;

let originalConsoleError;

before(() => {
  originalConsoleError = console.error;
  consoleErrorSpy = mock.method(console, 'error', (...args) => {
    if (typeof args[0] === 'string' && args[0].includes('react-test-renderer is deprecated')) return;
    originalConsoleError.call(console, ...args);
  });
});

after(() => {
  if (consoleErrorSpy) consoleErrorSpy.mock.restore();
});

// ─── snapshot tests (existing) ───────────────────────────────────────────────
let component;

beforeEach(() => {
  act(() => {
    component = renderer.create(
      <VectorMetaTable
        metaArray={[{
          features: { GRAND_ID: 4886 },
          legend: [{ Identifier: 'GRAND_ID' }],
          featureTitle: 'Choclococha',
        }]}
      />,
    );
  });
});

test('Check that there is not popup', (t) => {
  t.assert.snapshot(component.toJSON());
});

test('If there is a valuemap, use valuemap', (t) => {
  act(() => {
    component = renderer.create(
      <VectorMetaTable
        metaArray={[{
          features: { GRAND_ID: 4886, Urborrur: 'U' },
          legend: [
            { Identifier: 'GRAND_ID' },
            { Identifier: 'Urborrur', ValueMap: { U: 'Urban', R: 'Rural' } },
          ],
          featureTitle: 'Choclococha',
        }]}
      />,
    );
  });
  t.assert.snapshot(component.toJSON());
});

// ─── shouldComponentUpdate ───────────────────────────────────────────────────
describe('shouldComponentUpdate', () => {
  const baseMetaArray = (val) => [{
    features: { NAME: val },
    legend: [{ Identifier: 'NAME' }],
    featureTitle: 'Feature',
  }];

  it('prevents re-render when id and title both match', () => {
    const { rerender } = render(
      <VectorMetaTable id={1} title="dam" metaArray={baseMetaArray('Alpha')} />,
    );
    assertInDocument(screen.getByText('Alpha'));

    rerender(<VectorMetaTable id={1} title="dam" metaArray={baseMetaArray('Beta')} />);
    // shouldComponentUpdate returned false — output unchanged
    assertInDocument(screen.getByText('Alpha'));
    assertNotInDocument(screen.queryByText('Beta'));
  });

  it('allows re-render when id changes', () => {
    const { rerender } = render(
      <VectorMetaTable id={1} title="dam" metaArray={baseMetaArray('Alpha')} />,
    );
    rerender(<VectorMetaTable id={2} title="dam" metaArray={baseMetaArray('Beta')} />);
    assertInDocument(screen.getByText('Beta'));
  });

  it('allows re-render when title changes', () => {
    const { rerender } = render(
      <VectorMetaTable id={1} title="dam" metaArray={baseMetaArray('Alpha')} />,
    );
    rerender(<VectorMetaTable id={1} title="lake" metaArray={baseMetaArray('Beta')} />);
    assertInDocument(screen.getByText('Beta'));
  });

  it('allows re-render when id is not set', () => {
    const { rerender } = render(
      <VectorMetaTable title="dam" metaArray={baseMetaArray('Alpha')} />,
    );
    rerender(<VectorMetaTable title="dam" metaArray={baseMetaArray('Beta')} />);
    assertInDocument(screen.getByText('Beta'));
  });

  it('allows re-render when title is not set', () => {
    const { rerender } = render(
      <VectorMetaTable id={1} metaArray={baseMetaArray('Alpha')} />,
    );
    rerender(<VectorMetaTable id={1} metaArray={baseMetaArray('Beta')} />);
    assertInDocument(screen.getByText('Beta'));
  });
});

// ─── render branches ─────────────────────────────────────────────────────────
describe('VectorMetaTable render', () => {
  it('uses featureTitle as the table header', () => {
    render(
      <VectorMetaTable
        metaArray={[{
          features: { ID: 1 },
          legend: [{ Identifier: 'ID' }],
          featureTitle: 'My Dam',
        }]}
      />,
    );
    assertHasTextContent(screen.getByRole('columnheader'), 'My Dam');
  });

  it('falls back to "obj.title <index+1>" when featureTitle is absent', () => {
    render(
      <VectorMetaTable
        metaArray={[{
          features: { ID: 1 },
          legend: [{ Identifier: 'ID' }],
          title: 'River',
        }]}
      />,
    );
    assertHasTextContent(screen.getByRole('columnheader'), 'River 1');
  });

  it('renders the Identifier as cell label when Title is absent', () => {
    render(
      <VectorMetaTable
        metaArray={[{
          features: { GRAND_ID: 42 },
          legend: [{ Identifier: 'GRAND_ID' }],
          featureTitle: 'Feature',
        }]}
      />,
    );
    assertInDocument(screen.getByText('GRAND_ID'));
  });

  it('renders Title as cell label when Title is present', () => {
    render(
      <VectorMetaTable
        metaArray={[{
          features: { GRAND_ID: 42 },
          legend: [{ Identifier: 'GRAND_ID', Title: 'Dam ID' }],
          featureTitle: 'Feature',
        }]}
      />,
    );
    assertInDocument(screen.getByText('Dam ID'));
  });

  it('formats integer feature values with toLocaleString when DataType=int and Function≠Identify', () => {
    render(
      <VectorMetaTable
        metaArray={[{
          features: { AREA: 1234567 },
          legend: [{ Identifier: 'AREA', DataType: 'int', Function: 'Style' }],
          featureTitle: 'Feature',
        }]}
      />,
    );
    assertInDocument(screen.getByText((1234567).toLocaleString('en')));
  });

  it('does not format integer when Function=Identify', () => {
    render(
      <VectorMetaTable
        metaArray={[{
          features: { AREA: 1234567 },
          legend: [{ Identifier: 'AREA', DataType: 'int', Function: 'Identify' }],
          featureTitle: 'Feature',
        }]}
      />,
    );
    // raw numeric value (not locale-formatted), rendered as-is via metaFeaturesIdentifierValue
    assertInDocument(screen.getByText('1234567'));
  });

  it('skips row entirely when feature value is null/missing', () => {
    const { container } = render(
      <VectorMetaTable
        metaArray={[{
          features: {},
          legend: [{ Identifier: 'MISSING_FIELD' }],
          featureTitle: 'Feature',
        }]}
      />,
    );
    assert.equal(container.querySelectorAll('tbody tr').length, 0);
  });

  it('renders Description tooltip when Description is present', () => {
    render(
      <VectorMetaTable
        metaArray={[{
          features: { NAME: 'Foo' },
          legend: [{ Identifier: 'NAME', Description: 'The feature name' }],
          featureTitle: 'Feature',
        }]}
      />,
    );
    assertInDocument(screen.getByTestId('vector-tooltip'));
    assertHasTextContent(screen.getByTestId('vector-tooltip'), 'The feature name');
  });

  it('does not render a Description tooltip when Description is absent', () => {
    render(
      <VectorMetaTable
        metaArray={[{
          features: { NAME: 'Foo' },
          legend: [{ Identifier: 'NAME' }],
          featureTitle: 'Feature',
        }]}
      />,
    );
    assertNotInDocument(screen.queryByTestId('vector-tooltip'));
  });

  it('renders Units next to the value when Units is set', () => {
    render(
      <VectorMetaTable
        metaArray={[{
          features: { AREA: 100 },
          legend: [{ Identifier: 'AREA', Units: 'km²' }],
          featureTitle: 'Feature',
        }]}
      />,
    );
    assertInDocument(screen.getByText('km²'));
  });

  it('does not render a Units span when Units is absent', () => {
    const { container } = render(
      <VectorMetaTable
        metaArray={[{
          features: { AREA: 100 },
          legend: [{ Identifier: 'AREA' }],
          featureTitle: 'Feature',
        }]}
      />,
    );
    // Only one <span> (the value itself), no units span
    const spans = container.querySelectorAll('td span');
    assert.equal(spans.length, 1);
  });

  it('renders multiple metaArray entries as separate tables', () => {
    render(
      <VectorMetaTable
        metaArray={[
          {
            features: { ID: 1 },
            legend: [{ Identifier: 'ID' }],
            featureTitle: 'Dam A',
          },
          {
            features: { ID: 2 },
            legend: [{ Identifier: 'ID' }],
            featureTitle: 'Dam B',
          },
        ]}
      />,
    );
    assertInDocument(screen.getByText('Dam A'));
    assertInDocument(screen.getByText('Dam B'));
  });

  it('renders ValueMap lookup value instead of raw feature value', () => {
    render(
      <VectorMetaTable
        metaArray={[{
          features: { STATUS: 'U' },
          legend: [{ Identifier: 'STATUS', ValueMap: { U: 'Urban', R: 'Rural' } }],
          featureTitle: 'Feature',
        }]}
      />,
    );
    assertInDocument(screen.getByText('Urban'));
    assertNotInDocument(screen.queryByText('U'));
  });
});
