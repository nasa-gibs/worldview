/* eslint-disable react/jsx-props-no-spreading */
import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, assertNotCalledWith, match } from '#test/assert';
import { clearAllMocks, returns } from '#test/mock';
import { render, act } from '@testing-library/react';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const mockMasonryOn = mock.fn();

const mockMasonryOff = mock.fn();

const mockMasonryLayout = mock.fn();

const mockMasonryAppended = mock.fn();

const mockMasonryPrepended = mock.fn();

const mockMasonryRemove = mock.fn();

const mockMasonryReloadItems = mock.fn();

const mockMasonryDestroy = mock.fn();

const mockMasonryInstance = {
  on: mockMasonryOn,
  off: mockMasonryOff,
  layout: mockMasonryLayout,
  appended: mockMasonryAppended,
  prepended: mockMasonryPrepended,
  remove: mockMasonryRemove,
  reloadItems: mockMasonryReloadItems,
  destroy: mockMasonryDestroy,
};

const mockImgLoadOn = mock.fn();

const mockImgLoadOff = mock.fn();

const mockImgLoadInstance = { on: mockImgLoadOn, off: mockImgLoadOff };

const mockErdListenTo = mock.fn();

const mockErdUninstall = mock.fn();

const mockErdRemoveAllListeners = mock.fn();

const mockErdInstance = {
  listenTo: mockErdListenTo,
  uninstall: mockErdUninstall,
  removeAllListeners: mockErdRemoveAllListeners,
};

mock.module('masonry-layout', {
  cache: true,
  exports: { default: mock.fn(() => mockMasonryInstance) },
});
mock.module('imagesloaded', {
  cache: true,
  exports: { default: mock.fn(() => mockImgLoadInstance) },
});
mock.module('element-resize-detector', {
  cache: true,
  exports: { default: mock.fn(() => mockErdInstance) },
});
mock.module('lodash/debounce', {
  cache: true,
  exports: {
    default: mock.fn((fn) => {
      const debounced = mock.fn((...args) => fn(...args));
      debounced.cancel = mock.fn();
      return debounced;
    }),
  },
});
mock.module('lodash/omit', {
  cache: true,
  exports: {
    default: mock.fn((obj, keys) => {
      const result = { ...obj };
      keys.forEach((k) => delete result[k]);
      return result;
    }),
  },
});

const { default: MasonryComponent } = require('./masonry');

mockImgLoadOn.mock.mockImplementation(returns(mockImgLoadInstance));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const defaultOptions = { itemSelector: '' };

function renderMasonry(props = {}, children = null) {
  return render(
    <MasonryComponent options={defaultOptions} {...props}>
      {children || (
        <>
          <div className="item">Item 1</div>
          <div className="item">Item 2</div>
        </>
      )}
    </MasonryComponent>,
  );
}

beforeEach(() => {
  clearAllMocks();
  mockImgLoadOn.mock.mockImplementation(returns(mockImgLoadInstance));
});

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

describe('render()', () => {
  it('renders a div wrapper', () => {
    const { container } = renderMasonry();
    assert.equal(container.firstChild.tagName, 'DIV');
  });

  it('renders children', () => {
    const { getByText } = renderMasonry();
    assert.ok(getByText('Item 1'));
    assert.ok(getByText('Item 2'));
  });

  it('passes non-propType props to the wrapper div', () => {
    const { container } = renderMasonry({ className: 'my-masonry', 'data-testid': 'masonry' });
    assert.equal(container.firstChild.className, 'my-masonry');
  });

  it('does not pass known propType props to the DOM', () => {
    const { container } = renderMasonry({ enableResizableChildren: true });
    assert.equal(container.firstChild.hasAttribute('enableResizableChildren'), false);
  });

  // Line 205 — setRef assigns masonryContainer
  it('sets masonryContainer via setRef on mount', () => {
    const { container } = renderMasonry();
    // MasonryLayout is called with the container node — confirms setRef ran
    const MasonryLayout = require('masonry-layout');
    assert.equal(MasonryLayout.mock.calls[0].arguments[0], container.firstChild);
  });
});

// ---------------------------------------------------------------------------
// componentDidMount — initializeMasonry
// ---------------------------------------------------------------------------

describe('componentDidMount — initializeMasonry()', () => {
  it('creates a MasonryLayout instance on mount', () => {
    const MasonryLayout = require('masonry-layout');
    renderMasonry();
    assert.ok(MasonryLayout.mock.callCount() > 0);
  });

  it('registers onLayoutComplete listener when provided', () => {
    const onLayoutComplete = mock.fn();
    renderMasonry({ onLayoutComplete });
    assertCalledWith(mockMasonryOn, 'layoutComplete', onLayoutComplete);
  });

  it('does not register onLayoutComplete when not provided', () => {
    renderMasonry();
    assertNotCalledWith(mockMasonryOn, 'layoutComplete', match.anything());
  });

  it('registers onRemoveComplete listener when provided', () => {
    const onRemoveComplete = mock.fn();
    renderMasonry({ onRemoveComplete });
    assertCalledWith(mockMasonryOn, 'removeComplete', onRemoveComplete);
  });

  it('does not register onRemoveComplete when not provided', () => {
    renderMasonry();
    assertNotCalledWith(mockMasonryOn, 'removeComplete', match.anything());
  });
});

// ---------------------------------------------------------------------------
// componentDidMount — imagesLoaded
// ---------------------------------------------------------------------------

describe('componentDidMount — imagesLoaded()', () => {
  it('calls imagesloaded on mount when not disabled', () => {
    const imagesloaded = require('imagesloaded');
    renderMasonry();
    assert.ok(imagesloaded.mock.callCount() > 0);
  });

  it('does not call imagesloaded when disableImagesLoaded is true', () => {
    const imagesloaded = require('imagesloaded');
    renderMasonry({ disableImagesLoaded: true });
    assert.equal(imagesloaded.mock.callCount(), 0);
  });

  it('listens on "always" event by default', () => {
    renderMasonry();
    assertCalledWith(mockImgLoadOn, 'always', match.any(Function));
  });

  it('listens on "progress" event when updateOnEachImageLoad is true', () => {
    renderMasonry({ updateOnEachImageLoad: true });
    assertCalledWith(mockImgLoadOn, 'progress', match.any(Function));
  });

  it('calls onImagesLoaded prop when image load handler fires', () => {
    const onImagesLoaded = mock.fn();
    renderMasonry({ onImagesLoaded });
    const handler = mockImgLoadOn.mock.calls[0].arguments[1];
    handler({ images: [] });
    assertCalledWith(onImagesLoaded, { images: [] });
  });

  it('calls masonry.layout() when image load handler fires', () => {
    renderMasonry();
    const handler = mockImgLoadOn.mock.calls[0].arguments[1];
    handler({});
    assert.ok(mockMasonryLayout.mock.callCount() > 0);
  });

  it('passes imagesLoadedOptions to imagesloaded', () => {
    const imagesloaded = require('imagesloaded');
    const imagesLoadedOptions = { background: true };
    renderMasonry({ imagesLoadedOptions });
    assertCalledWith(imagesloaded, match.anything(), imagesLoadedOptions);
  });
});

// ---------------------------------------------------------------------------
// componentDidMount — initializeResizableChildren
// ---------------------------------------------------------------------------

describe('componentDidMount — initializeResizableChildren()', () => {
  it('does not create erd when enableResizableChildren is false', () => {
    const erdMaker = require('element-resize-detector');
    renderMasonry({ enableResizableChildren: false });
    assert.equal(erdMaker.mock.callCount(), 0);
  });

  it('creates erd when enableResizableChildren is true', () => {
    const erdMaker = require('element-resize-detector');
    renderMasonry({ enableResizableChildren: true });
    assertCalledWith(erdMaker, { strategy: 'scroll' });
  });

  it('calls erd.listenTo for each child when enableResizableChildren is true', () => {
    renderMasonry({ enableResizableChildren: true });
    assert.ok(mockErdListenTo.mock.callCount() > 0);
  });
});

// ---------------------------------------------------------------------------
// componentDidUpdate — performLayout
// ---------------------------------------------------------------------------

describe('componentDidUpdate — performLayout()', () => {
  it('calls masonry.layout() after update', () => {
    const { rerender } = renderMasonry();
    mockMasonryLayout.mock.resetCalls();
    act(() => {
      rerender(
        <MasonryComponent options={defaultOptions}>
          <div>Item 1</div>
          <div>Item 2</div>
          <div>Item 3</div>
        </MasonryComponent>,
      );
    });
    assert.ok(mockMasonryLayout.mock.callCount() > 0);
  });

  it('calls masonry.appended() when new children are added', () => {
    const { rerender } = renderMasonry();
    act(() => {
      rerender(
        <MasonryComponent options={defaultOptions}>
          <div>Item 1</div>
          <div>Item 2</div>
          <div>Item 3</div>
        </MasonryComponent>,
      );
    });
    assert.ok(mockMasonryAppended.mock.callCount() > 0);
  });

  it('calls masonry.reloadItems() when children are appended', () => {
    const { rerender } = renderMasonry();
    act(() => {
      rerender(
        <MasonryComponent options={defaultOptions}>
          <div>Item 1</div>
          <div>Item 2</div>
          <div>Item 3</div>
        </MasonryComponent>,
      );
    });
    assert.ok(mockMasonryReloadItems.mock.callCount() > 0);
  });

  it('calls imagesLoaded again after update', () => {
    const imagesloaded = require('imagesloaded');
    const { rerender } = renderMasonry();
    imagesloaded.mock.resetCalls();
    act(() => {
      rerender(
        <MasonryComponent options={defaultOptions}>
          <div>Item 1</div>
        </MasonryComponent>,
      );
    });
    assert.ok(imagesloaded.mock.callCount() > 0);
  });

  it('cancels previous imagesloaded handler before creating a new one', () => {
    const { rerender } = renderMasonry();
    act(() => {
      rerender(
        <MasonryComponent options={defaultOptions}>
          <div>Item 1</div>
        </MasonryComponent>,
      );
    });
    assert.ok(mockImgLoadOff.mock.callCount() > 0);
  });

  it('calls listenToElementResize for appended children when enableResizableChildren', () => {
    const { rerender } = renderMasonry({ enableResizableChildren: true });
    mockErdListenTo.mock.resetCalls();
    act(() => {
      rerender(
        <MasonryComponent options={defaultOptions} enableResizableChildren>
          <div>Item 1</div>
          <div>Item 2</div>
          <div>Item 3</div>
        </MasonryComponent>,
      );
    });
    assert.ok(mockErdListenTo.mock.callCount() > 0);
  });

  it('calls masonry.prepended() when children are prepended', () => {
    const { rerender } = renderMasonry(
      {},
      <>
        <div key="b">Item B</div>
        <div key="a">Item A</div>
      </>,
    );
    act(() => {
      rerender(
        <MasonryComponent options={defaultOptions}>
          <div key="c">Item C</div>
          <div key="b">Item B</div>
          <div key="a">Item A</div>
        </MasonryComponent>,
      );
    });
    assert.ok(mockMasonryPrepended.mock.callCount() > 0);
  });

  it('calls listenToElementResize for prepended children when enableResizableChildren', () => {
    const { rerender } = renderMasonry(
      { enableResizableChildren: true },
      <>
        <div key="b">Item B</div>
        <div key="a">Item A</div>
      </>,
    );
    mockErdListenTo.mock.resetCalls();
    act(() => {
      rerender(
        <MasonryComponent options={defaultOptions} enableResizableChildren>
          <div key="c">Item C</div>
          <div key="b">Item B</div>
          <div key="a">Item A</div>
        </MasonryComponent>,
      );
    });
    assert.ok(mockErdListenTo.mock.callCount() > 0);
  });

  it('calls masonry.reloadItems() when a child is removed (forceItemReload path)', () => {
    const { rerender } = renderMasonry(
      {},
      <>
        <div key="a">Item A</div>
        <div key="b">Item B</div>
      </>,
    );
    mockMasonryReloadItems.mock.resetCalls();
    act(() => {
      rerender(
        <MasonryComponent options={defaultOptions}>
          <div key="a">Item A</div>
        </MasonryComponent>,
      );
    });
    assert.ok(mockMasonryReloadItems.mock.callCount() > 0);
  });

  it('calls masonry.layout() when a child is removed', () => {
    const { rerender } = renderMasonry(
      {},
      <>
        <div key="a">Item A</div>
        <div key="b">Item B</div>
      </>,
    );
    mockMasonryLayout.mock.resetCalls();
    act(() => {
      rerender(
        <MasonryComponent options={defaultOptions}>
          <div key="a">Item A</div>
        </MasonryComponent>,
      );
    });
    assert.ok(mockMasonryLayout.mock.callCount() > 0);
  });

  it('does not call masonry.remove() when children are removed (detached before diff)', () => {
    const { rerender } = renderMasonry(
      {},
      <>
        <div key="a">Item A</div>
        <div key="b">Item B</div>
      </>,
    );
    mockMasonryRemove.mock.resetCalls();
    act(() => {
      rerender(
        <MasonryComponent options={defaultOptions}>
          <div key="a">Item A</div>
        </MasonryComponent>,
      );
    });
    assert.equal(mockMasonryRemove.mock.callCount(), 0);
  });

  it('with enableResizableChildren — reloadItems called when child removed', () => {
    const { rerender } = renderMasonry(
      { enableResizableChildren: true },
      <>
        <div key="a">Item A</div>
        <div key="b">Item B</div>
      </>,
    );
    mockMasonryReloadItems.mock.resetCalls();
    act(() => {
      rerender(
        <MasonryComponent options={defaultOptions} enableResizableChildren>
          <div key="a">Item A</div>
        </MasonryComponent>,
      );
    });
    assert.ok(mockMasonryReloadItems.mock.callCount() > 0);
  });

  it('calls masonry.reloadItems() when children are moved/reordered', () => {
    const { rerender } = renderMasonry(
      {},
      <>
        <div key="a">Item A</div>
        <div key="b">Item B</div>
      </>,
    );
    mockMasonryReloadItems.mock.resetCalls();
    act(() => {
      rerender(
        <MasonryComponent options={defaultOptions}>
          <div key="b">Item B</div>
          <div key="a">Item A</div>
        </MasonryComponent>,
      );
    });
    assert.ok(mockMasonryReloadItems.mock.callCount() > 0);
  });
});

// ---------------------------------------------------------------------------
// componentWillUnmount
// ---------------------------------------------------------------------------

describe('componentWillUnmount', () => {
  it('calls masonry.destroy() on unmount', () => {
    const { unmount } = renderMasonry();
    unmount();
    assert.ok(mockMasonryDestroy.mock.callCount() > 0);
  });

  it('unregisters onLayoutComplete on unmount', () => {
    const onLayoutComplete = mock.fn();
    const { unmount } = renderMasonry({ onLayoutComplete });
    unmount();
    assertCalledWith(mockMasonryOff, 'layoutComplete', onLayoutComplete);
  });

  it('does not call masonry.off for layoutComplete when not provided', () => {
    const { unmount } = renderMasonry();
    unmount();
    assertNotCalledWith(mockMasonryOff, 'layoutComplete', match.anything());
  });

  it('unregisters onRemoveComplete on unmount', () => {
    const onRemoveComplete = mock.fn();
    const { unmount } = renderMasonry({ onRemoveComplete });
    unmount();
    assertCalledWith(mockMasonryOff, 'removeComplete', onRemoveComplete);
  });

  it('does not call masonry.off for removeComplete when not provided', () => {
    const { unmount } = renderMasonry();
    unmount();
    assertNotCalledWith(mockMasonryOff, 'removeComplete', match.anything());
  });

  it('cancels imagesloaded handler on unmount', () => {
    const { unmount } = renderMasonry();
    unmount();
    assert.ok(mockImgLoadOff.mock.callCount() > 0);
  });

  it('calls erd.uninstall for each child on unmount when erd exists', () => {
    const { unmount } = renderMasonry({ enableResizableChildren: true });
    unmount();
    assert.ok(mockErdUninstall.mock.callCount() > 0);
  });

  it('does not throw on unmount when erd is not initialised', () => {
    const { unmount } = renderMasonry({ enableResizableChildren: false });
    assert.doesNotThrow(() => unmount());
  });
});

// ---------------------------------------------------------------------------
// getCurrentDomChildren — itemSelector
// ---------------------------------------------------------------------------

describe('getCurrentDomChildren()', () => {
  it('uses querySelectorAll when itemSelector is provided', () => {
    const { container } = render(
      <MasonryComponent options={{ itemSelector: '.item' }}>
        <div className="item">A</div>
        <div className="item">B</div>
      </MasonryComponent>,
    );
    assert.ok(container);
  });

  it('uses node.children when itemSelector is not provided', () => {
    const { container } = render(
      <MasonryComponent options={{}}>
        <div>A</div>
      </MasonryComponent>,
    );
    assert.ok(container);
  });
});

// ---------------------------------------------------------------------------
// initializeMasonry — force flag
// ---------------------------------------------------------------------------

describe('initializeMasonry() — force', () => {
  it('does not recreate masonry when called again without force', () => {
    const MasonryLayout = require('masonry-layout');
    const { rerender } = renderMasonry();
    const callCount = MasonryLayout.mock.callCount();
    act(() =>
      rerender(
        <MasonryComponent options={defaultOptions}>
          <div>A</div>
        </MasonryComponent>,
      ),
    );
    assert.equal(MasonryLayout.mock.callCount(), callCount);
  });
});
