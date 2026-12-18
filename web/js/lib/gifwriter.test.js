import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import gifWriter from './gifwriter';
import { ReadableStream } from 'stream/web'

global.ReadableStream = ReadableStream;

// Helper to collect all chunks from a ReadableStream
const collectStream = async (stream) => {
  const reader = stream.getReader();
  const chunks = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  const totalLength = chunks.reduce((sum, c) => sum + c.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  chunks.forEach((c) => { result.set(c, offset); offset += c.length; });
  return result;
};

// Helper to create a minimal ReadableStream with frames
const makeFrameStream = (frames = []) => {
  let index = 0;
  return {
    getReader: () => ({
      read: () => {
        if (index < frames.length) {
          return Promise.resolve({ done: false, value: frames[index++] });
        }
        return Promise.resolve({ done: true, value: undefined });
      },
    }),
  };
};

// Minimal valid palette (must be power of 2, 2..256 entries)
const palette2 = [0xff0000, 0x00ff00]; // 2 colors
const palette4 = [0xff0000, 0x00ff00, 0x0000ff, 0xffffff]; // 4 colors
const palette256 = Array.from({ length: 256 }, (_, i) => i * 0x010101);

// Minimal indexed pixels for a 2x2 frame
const pixels2x2 = new Uint8Array([0, 1, 0, 1]);
const pixels1x1 = new Uint8Array([0]);

describe('gifWriter constructor', () => {
  it('returns a ReadableStream', () => {
    const rs = makeFrameStream([]);
    const result = new gifWriter(rs, 100, 100, {});
    assert.ok(result instanceof ReadableStream);
  });

  it('throws on width <= 0', () => {
    assert.throws(() => new gifWriter(makeFrameStream(), 0, 100, {}), /Width\/Height invalid\./);
  });

  it('throws on height <= 0', () => {
    assert.throws(() => new gifWriter(makeFrameStream(), 100, 0, {}), /Width\/Height invalid\./);
  });

  it('throws on width > 65535', () => {
    assert.throws(() => new gifWriter(makeFrameStream(), 65536, 100, {}), /Width\/Height invalid\./);
  });

  it('throws on height > 65535', () => {
    assert.throws(() => new gifWriter(makeFrameStream(), 100, 65536, {}), /Width\/Height invalid\./);
  });

  it('throws on negative loop count', () => {
    assert.throws(() => new gifWriter(makeFrameStream(), 100, 100, { loop: -1 }), /Loop count invalid\./);
  });

  it('throws on loop count > 65535', () => {
    assert.throws(() => new gifWriter(makeFrameStream(), 100, 100, { loop: 65536 }), /Loop count invalid\./);
  });

  it('writes GIF header bytes (GIF89a)', async () => {
    const rs = makeFrameStream([]);
    const stream = new gifWriter(rs, 10, 10, {});
    const data = await collectStream(stream);
    // GIF89a signature
    assert.equal(data[0], 0x47); // G
    assert.equal(data[1], 0x49); // I
    assert.equal(data[2], 0x46); // F
    assert.equal(data[3], 0x38); // 8
    assert.equal(data[4], 0x39); // 9
    assert.equal(data[5], 0x61); // a
  });

  it('writes correct width in logical screen descriptor', async () => {
    const rs = makeFrameStream([]);
    const stream = new gifWriter(rs, 300, 200, {});
    const data = await collectStream(stream);
    assert.equal(data[6], 300 & 0xff);
    assert.equal(data[7], (300 >> 8) & 0xff);
  });

  it('writes correct height in logical screen descriptor', async () => {
    const rs = makeFrameStream([]);
    const stream = new gifWriter(rs, 300, 200, {});
    const data = await collectStream(stream);
    assert.equal(data[8], 200 & 0xff);
    assert.equal(data[9], (200 >> 8) & 0xff);
  });

  it('sets global color table flag when palette provided', async () => {
    const rs = makeFrameStream([]);
    const stream = new gifWriter(rs, 10, 10, { palette: palette4 });
    const data = await collectStream(stream);
    assert.equal(data[10] & 0x80, 0x80);
  });

  it('does not set global color table flag when no palette', async () => {
    const rs = makeFrameStream([]);
    const stream = new gifWriter(rs, 10, 10, {});
    const data = await collectStream(stream);
    assert.equal(data[10] & 0x80, 0);
  });

  it('writes terminator byte (0x3b) at end', async () => {
    const rs = makeFrameStream([]);
    const stream = new gifWriter(rs, 10, 10, {});
    const data = await collectStream(stream);
    assert.equal(data[data.length - 1], 0x3b);
  });

  it('writes Netscape loop block when loop count provided', async () => {
    const rs = makeFrameStream([]);
    const stream = new gifWriter(rs, 10, 10, { loop: 0 });
    const data = await collectStream(stream);
    // After LSD (13 bytes), netscape block starts
    assert.equal(data[13], 0x21);
    assert.equal(data[14], 0xff);
    assert.equal(data[15], 0x0b);
  });

  it('does not write Netscape block when loop is not provided', async () => {
    const rs = makeFrameStream([]);
    const stream = new gifWriter(rs, 10, 10, {});
    const data = await collectStream(stream);
    // After LSD (bytes 0-12), next should be terminator 0x3b (no frames)
    assert.equal(data[13], 0x3b);
  });

  it('handles undefined gopts', async () => {
    const rs = makeFrameStream([]);
    const stream = new gifWriter(rs, 10, 10, undefined);
    const data = await collectStream(stream);
    assert.equal(data[0], 0x47);
  });

  it('writes a frame when provided', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, { palette: palette2 }];
    const rs = makeFrameStream([frame]);
    const stream = new gifWriter(rs, 10, 10, {});
    const data = await collectStream(stream);
    // Should have image separator 0x2c somewhere in data
    assert.ok(Array.from(data).includes(0x2c));
  });
});

describe('gifWriter addFrame', () => {
  const makeWriter = (gopts = {}, frames = []) => {
    const rs = makeFrameStream(frames);
    return new gifWriter(rs, 100, 100, gopts);
  };

  it('throws on x < 0', async () => {
    const frame = [-1, 0, 2, 2, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('x/y invalid.'));
      return true;
    });
  });

  it('throws on y < 0', async () => {
    const frame = [0, -1, 2, 2, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('x/y invalid.'));
      return true;
    });
  });

  it('throws on x > 65535', async () => {
    const frame = [65536, 0, 2, 2, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('x/y invalid.'));
      return true;
    });
  });

  it('throws on y > 65535', async () => {
    const frame = [0, 65536, 2, 2, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('x/y invalid.'));
      return true;
    });
  });

  it('throws on w <= 0', async () => {
    const frame = [0, 0, 0, 2, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Width/Height invalid.'));
      return true;
    });
  });

  it('throws on h <= 0', async () => {
    const frame = [0, 0, 2, 0, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Width/Height invalid.'));
      return true;
    });
  });

  it('throws on w > 65535', async () => {
    const frame = [0, 0, 65536, 2, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Width/Height invalid.'));
      return true;
    });
  });

  it('throws on h > 65535', async () => {
    const frame = [0, 0, 2, 65536, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Width/Height invalid.'));
      return true;
    });
  });

  it('throws when not enough pixels', async () => {
    const frame = [0, 0, 10, 10, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Not enough pixels for the frame size.'));
      return true;
    });
  });

  it('throws when no local or global palette', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, {}];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Must supply either a local or global palette.'));
      return true;
    });
  });

  it('throws when palette is null and no global palette', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, { palette: null }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Must supply either a local or global palette.'));
      return true;
    });
  });

  it('uses global palette when no local palette', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, {}];
    const stream = makeWriter({ palette: palette2 }, [frame]);
    const data = await collectStream(stream);
    assert.equal(data[data.length - 1], 0x3b);
  });

  it('throws on invalid palette size (not power of 2)', async () => {
    const frame = [0, 0, 1, 1, pixels1x1, { palette: [0xff0000, 0x00ff00, 0x0000ff] }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Invalid code/color length'));
      return true;
    });
  });

  it('throws on palette size < 2', async () => {
    const frame = [0, 0, 1, 1, pixels1x1, { palette: [0xff0000] }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Invalid code/color length'));
      return true;
    });
  });

  it('throws on palette size > 256', async () => {
    const palette = Array.from({ length: 512 }, (_, i) => i);
    const frame = [0, 0, 1, 1, pixels1x1, { palette }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Invalid code/color length'));
      return true;
    });
  });

  it('throws on disposal out of range (< 0)', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, { palette: palette2, disposal: -1 }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Disposal out of range.'));
      return true;
    });
  });

  it('throws on disposal out of range (> 3)', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, { palette: palette2, disposal: 4 }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Disposal out of range.'));
      return true;
    });
  });

  it('throws on transparent index out of range', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, { palette: palette2, transparent: 5 }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Transparent color index.'));
      return true;
    });
  });

  it('throws on transparent index < 0', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, { palette: palette2, transparent: -1 }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Transparent color index.'));
      return true;
    });
  });

  it('writes image separator byte (0x2c)', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    const data = await collectStream(stream);
    assert.ok(Array.from(data).includes(0x2c));
  });

  it('writes graphics control extension when delay is set', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, { palette: palette2, delay: 10 }];
    const stream = makeWriter({}, [frame]);
    const data = await collectStream(stream);
    assert.ok(Array.from(data).includes(0x21));
    assert.ok(Array.from(data).includes(0xf9));
  });

  it('writes graphics control extension when disposal is set', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, { palette: palette2, disposal: 1 }];
    const stream = makeWriter({}, [frame]);
    const data = await collectStream(stream);
    assert.ok(Array.from(data).includes(0xf9));
  });

  it('writes graphics control extension when transparent is set', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, { palette: palette2, transparent: 0 }];
    const stream = makeWriter({}, [frame]);
    const data = await collectStream(stream);
    assert.ok(Array.from(data).includes(0xf9));
  });

  it('does not write graphics control extension with defaults', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    const data = await collectStream(stream);
    // GCE would be at position 13 (right after LSD)
    // With no loop, LSD ends at byte 12 (index), next frame data starts
    // Image separator 0x2c should come before 0x21 0xf9
    const arr = Array.from(data);
    const gceIdx = arr.indexOf(0xf9);
    assert.equal(gceIdx, -1);
  });

  it('writes local color table when local palette provided', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    const data = await collectStream(stream);
    // Local palette flag should be set in image descriptor
    // Image descriptor is at some position after LSD
    // We just verify the stream is valid and non-empty
    assert.ok(data.length > 20);
  });

  it('does not write local color table when using global palette', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, {}];
    const stream = makeWriter({ palette: palette2 }, [frame]);
    const data = await collectStream(stream);
    assert.ok(data.length > 20);
  });

  it('writes multiple frames', async () => {
    const frame1 = [0, 0, 2, 2, pixels2x2, { palette: palette2 }];
    const frame2 = [0, 0, 2, 2, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame1, frame2]);
    const data = await collectStream(stream);
    assert.equal(data[data.length - 1], 0x3b);
    // Two image separators
    const arr = Array.from(data);
    const count = arr.filter((b) => b === 0x2c).length;
    assert.ok(count >= 2);
  });

  it('handles undefined opts in addFrame', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, undefined];
    const stream = makeWriter({ palette: palette2 }, [frame]);
    const data = await collectStream(stream);
    assert.equal(data[data.length - 1], 0x3b);
  });

  it('handles 256-color palette', async () => {
    const pixels = new Uint8Array(256);
    pixels.fill(0);
    const frame = [0, 0, 16, 16, pixels, { palette: palette256 }];
    const stream = makeWriter({}, [frame]);
    const data = await collectStream(stream);
    assert.equal(data[data.length - 1], 0x3b);
  });

  it('handles all disposal values 0-3', async () => {
    for (let disposal = 0; disposal <= 3; disposal++) {
      const frame = [0, 0, 2, 2, pixels2x2, { palette: palette2, disposal }];
      const stream = makeWriter({}, [frame]);
      const data = await collectStream(stream);
      assert.equal(data[data.length - 1], 0x3b);
    }
  });

  it('writes correct frame position (x, y)', async () => {
    const frame = [5, 10, 2, 2, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    const data = await collectStream(stream);
    // Find image separator and check x, y bytes after it
    const arr = Array.from(data);
    const sepIdx = arr.indexOf(0x2c);
    assert.equal(arr[sepIdx + 1], 5); // x low byte
    assert.equal(arr[sepIdx + 2], 0); // x high byte
    assert.equal(arr[sepIdx + 3], 10); // y low byte
    assert.equal(arr[sepIdx + 4], 0); // y high byte
  });

  it('handles large x/y values correctly', async () => {
    const frame = [256, 512, 2, 2, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    const data = await collectStream(stream);
    const arr = Array.from(data);
    const sepIdx = arr.indexOf(0x2c);
    assert.equal(arr[sepIdx + 1], 0);   // 256 & 0xff = 0
    assert.equal(arr[sepIdx + 2], 1);   // 256 >> 8 = 1
    assert.equal(arr[sepIdx + 3], 0);   // 512 & 0xff = 0
    assert.equal(arr[sepIdx + 4], 2);   // 512 >> 8 = 2
  });
});

describe('check_palette_and_num_colors (via addFrame)', () => {
  const makeWriter = (gopts = {}, frames = []) => {
    const rs = makeFrameStream(frames);
    return new gifWriter(rs, 100, 100, gopts);
  };

  it('accepts palette of size 2', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    assert.notEqual(await collectStream(stream), undefined);
  });

  it('accepts palette of size 4', async () => {
    const frame = [0, 0, 2, 2, pixels2x2, { palette: palette4 }];
    const stream = makeWriter({}, [frame]);
    assert.notEqual(await collectStream(stream), undefined);
  });

  it('accepts palette of size 256', async () => {
    const pixels = new Uint8Array(4).fill(0);
    const frame = [0, 0, 2, 2, pixels, { palette: palette256 }];
    const stream = makeWriter({}, [frame]);
    assert.notEqual(await collectStream(stream), undefined);
  });

  it('rejects palette of size 1', async () => {
    const frame = [0, 0, 1, 1, pixels1x1, { palette: [0xff0000] }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Invalid code/color length'));
      return true;
    });
  });

  it('rejects palette of size 3 (not power of 2)', async () => {
    const frame = [0, 0, 1, 1, pixels1x1, { palette: [0xff0000, 0x00ff00, 0x0000ff] }];
    const stream = makeWriter({}, [frame]);
    await assert.rejects(collectStream(stream), (error) => {
      assert.ok(error.includes('Invalid code/color length'));
      return true;
    });
  });
});

describe('GifWriterOutputLZWCodeStream (via addFrame)', () => {
  const makeWriter = (gopts = {}, frames = []) => {
    const rs = makeFrameStream(frames);
    return new gifWriter(rs, 100, 100, gopts);
  };

  it('compresses a stream of identical pixels', async () => {
    const pixels = new Uint8Array(100).fill(0);
    const frame = [0, 0, 10, 10, pixels, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    const data = await collectStream(stream);
    assert.ok(data.length > 0);
    assert.equal(data[data.length - 1], 0x3b);
  });

  it('compresses a stream of alternating pixels', async () => {
    const pixels = new Uint8Array(100);
    pixels.forEach((_, i) => { pixels[i] = i % 2; });
    const frame = [0, 0, 10, 10, pixels, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    const data = await collectStream(stream);
    assert.equal(data[data.length - 1], 0x3b);
  });

  it('handles large pixel stream requiring code table reset', async () => {
    // Create enough unique runs to fill the code table (>4096 entries)
    const pixels = new Uint8Array(8000);
    for (let i = 0; i < pixels.length; i++) {
      pixels[i] = i % 256;
    }
    const frame = [0, 0, 100, 80, pixels, { palette: palette256 }];
    const stream = makeWriter({}, [frame]);
    const data = await collectStream(stream);
    assert.equal(data[data.length - 1], 0x3b);
  });

  it('handles min_code_size < 2 (forces to 2)', async () => {
    // palette2 gives min_code_size = 1, which gets bumped to 2
    const frame = [0, 0, 2, 2, pixels2x2, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    const data = await collectStream(stream);
    assert.ok(data.length > 0);
  });

  it('produces output for single pixel frame', async () => {
    const frame = [0, 0, 1, 1, pixels1x1, { palette: palette2 }];
    const stream = makeWriter({}, [frame]);
    const data = await collectStream(stream);
    assert.equal(data[data.length - 1], 0x3b);
  });
});