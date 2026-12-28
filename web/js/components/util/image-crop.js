import { useState, useRef, useEffect } from 'react';
import PropTypes from 'prop-types';
import { ReactCrop } from 'react-image-crop';
import { createPortal } from 'react-dom';
import { pick, some } from 'lodash';

// https://stackoverflow.com/a/13139830
const TRANSPARENT_GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const DEFAULT_MAX_HEIGHT = typeof window === 'undefined' ? 0 : window.innerWidth;
const DEFAULT_MAX_WIDTH = typeof window === 'undefined' ? 0 : window.innerHeight;

function RenderCoordinates(props) {
  const { coordinates, topRightStyle, bottomLeftStyle } = props;
  if (bottomLeftStyle.width < 50) {
    return '';
  }
  return (
    <>
      <div
        id="wv-image-top"
        className="wv-image-coords wv-image-top noselect"
        style={topRightStyle}
      >
        {coordinates.topRight}
      </div>
      <div
        id="wv-image-bottom"
        className="wv-image-coords wv-image-bottom noselect"
        style={bottomLeftStyle}
      >
        {coordinates.bottomLeft}
      </div>
    </>
  );
}

function Crop({
  onClose = () => {},
  onChange,
  onDragStop = () => {},
  maxWidth = DEFAULT_MAX_WIDTH,
  maxHeight = DEFAULT_MAX_HEIGHT,
  showCoordinates = false,
  keepSelection = false,
  zIndex = 3,
  coordinates,
  topRightStyle,
  bottomLeftStyle,
  x = 20,
  y = 10,
  width = 30,
  height = 10,
}) {
  const [crop, setCrop] = useState({
    x,
    y,
    width,
    height,
    unit: 'px',
  });
  const prevCrop = useRef(crop);

  useEffect(() => {
    setCrop({
      x,
      y,
      width,
      height,
      unit: 'px',
    });
  }, [x, y, width, height]);

  const onFinishDrag = (cropBoundaries) => {
    const { width: cWidth, height: cHeight } = cropBoundaries;

    // https://github.com/DominicTobias/react-image-crop/issues/397
    const changed = cWidth && cWidth > 0 && cHeight && cHeight > 0 &&
        some(
          pick(cropBoundaries, 'x', 'y', 'width', 'height'),
          (value, key) => value !== prevCrop.current[key],
        );
    if (changed) {
      onDragStop(cropBoundaries);
    } else {
      onClose();
    }
  };

  const onDrag = (cropBoundaries) => {
    setCrop(cropBoundaries);
    if (cropBoundaries.width && cropBoundaries.height) {
      onChange(cropBoundaries);
    }
  };

  return createPortal(
    <>
      {showCoordinates && (
        <RenderCoordinates
          coordinates={coordinates}
          topRightStyle={topRightStyle}
          bottomLeftStyle={bottomLeftStyle}
        />
      )}

      <ReactCrop
        crop={crop}
        style={{
          background: crop.width && crop.height ? 'none' : 'rgba(0, 0, 0, 0.5)',
          zIndex,
          height: '100%',
        }}
        keepSelection={keepSelection}
        onComplete={onFinishDrag}
        onChange={onDrag}
      >
        <img src={TRANSPARENT_GIF} style={{ width: maxWidth, height: maxHeight }} />
      </ReactCrop>
    </>,
    document.getElementById('wv-content'),
  );
}
export default Crop;

RenderCoordinates.propTypes = {
  coordinates: PropTypes.oneOfType([PropTypes.object, PropTypes.oneOf(['null'])]),
  topRightStyle: PropTypes.oneOfType([PropTypes.object, PropTypes.oneOf(['null'])]),
  bottomLeftStyle: PropTypes.oneOfType([PropTypes.object, PropTypes.oneOf(['null'])]),
};

Crop.propTypes = {
  onChange: PropTypes.func.isRequired,
  onClose: PropTypes.func,
  onDragStop: PropTypes.func,
  bottomLeftStyle: PropTypes.oneOfType([PropTypes.object, PropTypes.oneOf(['null'])]),
  coordinates: PropTypes.oneOfType([PropTypes.object, PropTypes.oneOf(['null'])]),
  height: PropTypes.number,
  maxHeight: PropTypes.number,
  maxWidth: PropTypes.number,
  keepSelection: PropTypes.bool,
  showCoordinates: PropTypes.bool,
  topRightStyle: PropTypes.oneOfType([PropTypes.object, PropTypes.oneOf(['null'])]),
  width: PropTypes.number,
  x: PropTypes.number,
  y: PropTypes.number,
  zIndex: PropTypes.number,
};
