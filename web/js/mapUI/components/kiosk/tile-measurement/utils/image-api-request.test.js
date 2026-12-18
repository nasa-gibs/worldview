import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { assertCalledWith, match } from '#test/assert';
import { clearAllMocks, esModule, rejects, resolves } from '#test/mock';

mock.module('file-saver', { cache: true, exports: { saveAs: mock.fn() } });
// Stand-in for Jest's automock of axios.
mock.module('axios', { cache: true, exports: esModule({ default: { get: mock.fn() } }) });

const { default: axios } = require('axios');

const { saveAs } = require('file-saver');
const { default: fetchWMSImage } = require('./image-api-request');

const mockObjectUrl = 'blob:mock-object-url';

const mockLayer = 'MODIS_Terra_CorrectedReflectance_TrueColor';

const mockDate = '2024-06-15';

const mockExtent = [-100, 30, -80, 50];

const mockResponseData = new ArrayBuffer(8);

const mockContentType = 'image/jpeg';

function buildAxiosResponse(overrides = {}) {
  return {
    data: mockResponseData,
    headers: { 'content-type': mockContentType },
    ...overrides,
  };
}

describe('fetchWMSImage', () => {
  beforeEach(() => {
    clearAllMocks();
    mock.method(console, 'error', () => {});
    global.URL.createObjectURL = mock.fn(() => mockObjectUrl);
    global.URL.revokeObjectURL = mock.fn();
    axios.get.mock.mockImplementation(resolves(buildAxiosResponse()));
  });

  afterEach(() => {
    console.error.mock.restore();
  });

  // ── Return value ───────────────────────────────────────────────────────────

  describe('return value', () => {
    it('returns a blob object URL on success', async () => {
      const result = await fetchWMSImage(mockLayer, mockDate, mockExtent, false);
      assert.equal(result, mockObjectUrl);
    });

    it('returns null when axios throws', async () => {
      axios.get.mock.mockImplementation(rejects(new Error('Network error')));
      const result = await fetchWMSImage(mockLayer, mockDate, mockExtent, false);
      assert.equal(result, null);
    });
  });

  // ── axios.get call ────────────────────────────────────────────────────────

  describe('axios.get call', () => {
    it('calls axios.get with the correct base URL', async () => {
      await fetchWMSImage(mockLayer, mockDate, mockExtent, false);
      assertCalledWith(axios.get, 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi', match.anything());
    });

    it('calls axios.get with responseType "arraybuffer"', async () => {
      await fetchWMSImage(mockLayer, mockDate, mockExtent, false);
      assertCalledWith(axios.get, match.any(String), match.objectContaining({ responseType: 'arraybuffer' }));
    });

    it('calls axios.get exactly once', async () => {
      await fetchWMSImage(mockLayer, mockDate, mockExtent, false);
      assert.equal(axios.get.mock.callCount(), 1);
    });
  });

  // ── WMS params ─────────────────────────────────────────────────────────────

  describe('WMS params', () => {
    async function getParams() {
      await fetchWMSImage(mockLayer, mockDate, mockExtent, false);
      return axios.get.mock.calls[0].arguments[1].params;
    }

    it('sets version to "1.3.0"', async () => {
      assert.equal((await getParams()).version, '1.3.0');
    });

    it('sets service to "WMS"', async () => {
      assert.equal((await getParams()).service, 'WMS');
    });

    it('sets request to "GetMap"', async () => {
      assert.equal((await getParams()).request, 'GetMap');
    });

    it('sets format to "image/jpeg"', async () => {
      assert.equal((await getParams()).format, 'image/jpeg');
    });

    it('sets STYLE to "default"', async () => {
      assert.equal((await getParams()).STYLE, 'default');
    });

    it('sets CRS to "EPSG:3857"', async () => {
      assert.equal((await getParams()).CRS, 'EPSG:3857');
    });

    it('sets HEIGHT to "256"', async () => {
      assert.equal((await getParams()).HEIGHT, '256');
    });

    it('sets WIDTH to "256"', async () => {
      assert.equal((await getParams()).WIDTH, '256');
    });

    it('sets TIME to the provided date', async () => {
      assert.equal((await getParams()).TIME, mockDate);
    });

    it('sets layers to the provided layer', async () => {
      assert.equal((await getParams()).layers, mockLayer);
    });

    it('sets bbox from the extent when extent has no NaN', async () => {
      assert.equal((await getParams()).bbox, '-100,30,-80,50');
    });

    it('sets bbox to the full extent when extent contains NaN', async () => {
      await fetchWMSImage(mockLayer, mockDate, [NaN, 30, -80, 50], false);
      const params = axios.get.mock.calls[0].arguments[1].params;
      assert.equal(params.bbox, '-20037508.34,-20048966.1,20037508.34,20048966.1');
    });

    it('uses full extent bbox when any extent value is NaN', async () => {
      await fetchWMSImage(mockLayer, mockDate, [-100, NaN, NaN, NaN], false);
      const params = axios.get.mock.calls[0].arguments[1].params;
      assert.equal(params.bbox, '-20037508.34,-20048966.1,20037508.34,20048966.1');
    });

    it('builds bbox string as "x1,y1,x2,y2"', async () => {
      await fetchWMSImage(mockLayer, mockDate, [1, 2, 3, 4], false);
      const params = axios.get.mock.calls[0].arguments[1].params;
      assert.equal(params.bbox, '1,2,3,4');
    });
  });

  // ── Blob / URL.createObjectURL ─────────────────────────────────────────────

  describe('Blob and URL.createObjectURL', () => {
    it('calls URL.createObjectURL with a Blob', async () => {
      await fetchWMSImage(mockLayer, mockDate, mockExtent, false);
      assert.equal(URL.createObjectURL.mock.callCount(), 1);
      const arg = URL.createObjectURL.mock.calls[0].arguments[0];
      assert.ok(arg instanceof Blob);
    });

    it('creates the Blob with the content-type from response headers', async () => {
      await fetchWMSImage(mockLayer, mockDate, mockExtent, false);
      const blob = URL.createObjectURL.mock.calls[0].arguments[0];
      assert.equal(blob.type, mockContentType);
    });

    it('returns the result of URL.createObjectURL', async () => {
      global.URL.createObjectURL.mock.mockImplementation(() => 'blob:custom-url');
      const result = await fetchWMSImage(mockLayer, mockDate, mockExtent, false);
      assert.equal(result, 'blob:custom-url');
    });
  });

  // ── testMode ───────────────────────────────────────────────────────────────

  describe('testMode', () => {
    it('does NOT call saveAs when testMode is false', async () => {
      await fetchWMSImage(mockLayer, mockDate, mockExtent, false);
      assert.equal(saveAs.mock.callCount(), 0);
    });

    it('calls saveAs when testMode is true', async () => {
      await fetchWMSImage(mockLayer, mockDate, mockExtent, true);
      assert.equal(saveAs.mock.callCount(), 1);
    });

    it('calls saveAs with a Blob and the correct filename when testMode is true', async () => {
      await fetchWMSImage(mockLayer, mockDate, mockExtent, true);
      const [blob, filename] = saveAs.mock.calls[0].arguments;
      assert.ok(blob instanceof Blob);
      assert.equal(filename, `${mockLayer}.jpeg`);
    });

    it('calls saveAs with a Blob of type "image/jpeg" when testMode is true', async () => {
      await fetchWMSImage(mockLayer, mockDate, mockExtent, true);
      const blob = saveAs.mock.calls[0].arguments[0];
      assert.equal(blob.type, 'image/jpeg');
    });

    it('does NOT call saveAs when testMode is undefined', async () => {
      await fetchWMSImage(mockLayer, mockDate, mockExtent, undefined);
      assert.equal(saveAs.mock.callCount(), 0);
    });
  });

  // ── error handling ─────────────────────────────────────────────────────────

  describe('error handling', () => {
    it('calls console.error when axios throws', async () => {
      const mockError = new Error('Network error');
      axios.get.mock.mockImplementation(rejects(mockError));
      await fetchWMSImage(mockLayer, mockDate, mockExtent, false);
      assertCalledWith(console.error, mockError);
    });

    it('returns null when axios throws', async () => {
      axios.get.mock.mockImplementation(rejects(new Error('fail')));
      const result = await fetchWMSImage(mockLayer, mockDate, mockExtent, false);
      assert.equal(result, null);
    });

    it('does NOT call saveAs when axios throws', async () => {
      axios.get.mock.mockImplementation(rejects(new Error('fail')));
      await fetchWMSImage(mockLayer, mockDate, mockExtent, true);
      assert.equal(saveAs.mock.callCount(), 0);
    });

    it('does NOT call URL.createObjectURL when axios throws', async () => {
      axios.get.mock.mockImplementation(rejects(new Error('fail')));
      await fetchWMSImage(mockLayer, mockDate, mockExtent, false);
      assert.equal(URL.createObjectURL.mock.callCount(), 0);
    });

    it('calls console.error exactly once when axios throws', async () => {
      axios.get.mock.mockImplementation(rejects(new Error('fail')));
      await fetchWMSImage(mockLayer, mockDate, mockExtent, false);
      assert.equal(console.error.mock.callCount(), 1);
    });
  });
});
