import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  areaBgFill,
  solidBlackLineStroke,
  drawStyles,
  vectorStyles,
} from './charting-area-of-interest-style';
import { Fill, Stroke, Style } from 'ol/style';

describe('charting-area-of-interest-style', () => {
  it('should export areaBgFill as an instance of Fill', () => {
    assert.notEqual(areaBgFill, undefined);
    assert.ok(areaBgFill instanceof Fill);
  });

  it('should export solidBlackLineStroke as an instance of Stroke', () => {
    assert.notEqual(solidBlackLineStroke, undefined);
    assert.ok(solidBlackLineStroke instanceof Stroke);
  });

  it('should export drawStyles array with correct styles', () => {
    assert.notEqual(drawStyles, undefined);
    assert.equal(Array.isArray(drawStyles), true);
    assert.equal(drawStyles.length, 2);
    assert.ok(drawStyles[0] instanceof Style);
    assert.ok(drawStyles[1] instanceof Style);
  });

  it('should export vectorStyles array with correct styles', () => {
    assert.notEqual(vectorStyles, undefined);
    assert.equal(Array.isArray(vectorStyles), true);
    assert.equal(vectorStyles.length, 2);
    assert.ok(vectorStyles[0] instanceof Style);
    assert.ok(vectorStyles[1] instanceof Style);
  });
});
