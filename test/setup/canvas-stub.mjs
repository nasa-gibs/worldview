// Minimal canvas support for jsdom, which has no canvas implementation of its
// own. Replaces jest-canvas-mock: getContext() returns a recording-free
// CanvasRenderingContext2D whose drawing methods are no-ops and whose
// properties keep the values assigned to them.

const contexts = new WeakMap();

class ImageData {
  constructor (dataOrWidth, widthOrHeight, height) {
    if (typeof dataOrWidth === 'number') {
      this.width = dataOrWidth;
      this.height = widthOrHeight;
      this.data = new Uint8ClampedArray(this.width * this.height * 4);
    } else {
      this.data = dataOrWidth;
      this.width = widthOrHeight;
      this.height = height ?? dataOrWidth.length / 4 / widthOrHeight;
    }
  }
}

class Path2D {
  addPath () {}
  closePath () {}
  moveTo () {}
  lineTo () {}
  bezierCurveTo () {}
  quadraticCurveTo () {}
  arc () {}
  arcTo () {}
  ellipse () {}
  rect () {}
  roundRect () {}
}

const gradient = () => ({ addColorStop () {} });

// Drawing methods do nothing. They live on the prototype, as in a browser, so
// code can wrap or replace them there (canvg swaps out beginPath/closePath).
const noop = () => {};
const drawingMethods = [
  'arc', 'arcTo', 'beginPath', 'bezierCurveTo', 'clearRect', 'clip', 'closePath',
  'drawFocusIfNeeded', 'drawImage', 'ellipse', 'fill', 'fillRect', 'fillText', 'lineTo',
  'moveTo', 'putImageData', 'quadraticCurveTo', 'rect', 'reset', 'resetTransform',
  'restore', 'roundRect', 'rotate', 'save', 'scale', 'setTransform', 'stroke',
  'strokeRect', 'strokeText', 'transform', 'translate',
];

class CanvasRenderingContext2D {
  constructor (canvas) {
    this.canvas = canvas;
    this.fillStyle = '#000000';
    this.strokeStyle = '#000000';
    this.lineWidth = 1;
    this.font = '10px sans-serif';
    this.textAlign = 'start';
    this.textBaseline = 'alphabetic';
    this.globalAlpha = 1;
    this.globalCompositeOperation = 'source-over';
    this.imageSmoothingEnabled = true;
    this.lineDash = [];
  }

  measureText (text) { return { width: String(text).length * 6 }; }

  getImageData (x, y, w, h) { return new ImageData(w, h); }

  createImageData (w, h) {
    return typeof w === 'number' ? new ImageData(w, h) : new ImageData(w.width, w.height);
  }

  createLinearGradient () { return gradient(); }

  createRadialGradient () { return gradient(); }

  createConicGradient () { return gradient(); }

  createPattern () { return { setTransform () {} }; }

  getLineDash () { return this.lineDash.slice(); }

  setLineDash (segments) { this.lineDash = segments.slice(); }

  getTransform () {
    return {
      a: 1, b: 0, c: 0, d: 1, e: 0, f: 0,
    };
  }

  isPointInPath () { return false; }

  isPointInStroke () { return false; }
}
for (const name of drawingMethods) CanvasRenderingContext2D.prototype[name] = noop;

function createContext (canvas) {
  // Any other method a test happens to call is a no-op too.
  return new Proxy(new CanvasRenderingContext2D(canvas), {
    get (target, key) {
      if (key in target) return target[key];
      if (typeof key === 'symbol' || key === 'then') return undefined;
      return noop;
    },
  });
}

export function installCanvasStub (window) {
  const proto = window.HTMLCanvasElement.prototype;
  proto.getContext = function getContext (type) {
    if (type !== '2d') return null;
    if (!contexts.has(this)) contexts.set(this, createContext(this));
    return contexts.get(this);
  };
  proto.toDataURL = () => 'data:image/png;base64,00';
  proto.toBlob = function toBlob (callback, type = 'image/png') {
    callback(new window.Blob([], { type }));
  };
  window.ImageData ??= ImageData;
  window.Path2D ??= Path2D;
  window.CanvasRenderingContext2D = CanvasRenderingContext2D;
  for (const key of ['ImageData', 'Path2D']) {
    globalThis[key] ??= window[key];
  }
  globalThis.CanvasRenderingContext2D = CanvasRenderingContext2D;
}
