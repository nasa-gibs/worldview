import { describe, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { render } from '@testing-library/react';

mock.module('../util/scrollbar', {
  cache: true,
  exports: {
    default: ({ children, style }) => (
      <div data-testid="scrollbar" style={style}>
        {children}
      </div>
    ),
  },
});
mock.module('./about-section', {
  cache: true,
  exports: {
    default: ({ section }) => (
      <div data-testid={`about-section-${section}`}>{section}</div>
    ),
  },
});

const { default: AboutModal } = require('./about');

describe('AboutModal', () => {
  test('renders sections in the correct order', () => {
    const { container } = render(<AboutModal />);
    const sectionDivs = container.querySelectorAll('[data-testid^="about-section-"]');
    const sectionNames = Array.from(sectionDivs).map((el) => el.textContent);
    assert.deepEqual(sectionNames, [
      'welcome',
      'keyboard',
      'imagery',
      'acknowledgements',
      'disclaimer',
      'license',
    ]);
  });
});
