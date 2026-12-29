import PropTypes from 'prop-types';
import {
  UncontrolledTooltip,
} from 'reactstrap';

/*
 *
 * @class HoverTooltip
 * @extends React.Component
 */
function HoverTooltip(props) {
  const {
    delay, fade, innerClassName, isMobile, labelText, offset, placement, target,
  } = props;

  return !isMobile && (
    <UncontrolledTooltip
      id="center-align-tooltip"
      trigger="hover"
      target={target}
      boundariesElement="window"
      placement={placement}
      delay={delay}
      fade={fade}
      innerClassName={innerClassName}
      offset={offset}
    >
      {labelText}
    </UncontrolledTooltip>
  );
}

HoverTooltip.defaultProps = {
  placement: 'bottom',
  delay: { show: 50, hide: 0 },
  fade: true,
  innerClassName: '',
  offset: undefined,
};

HoverTooltip.propTypes = {
  delay: PropTypes.oneOfType([PropTypes.object, PropTypes.oneOf(['null'])]),
  fade: PropTypes.bool,
  innerClassName: PropTypes.string,
  isMobile: PropTypes.bool,
  labelText: PropTypes.string,
  offset: PropTypes.arrayOf(PropTypes.number),
  placement: PropTypes.string,
  target: PropTypes.string,
};

export default HoverTooltip;
