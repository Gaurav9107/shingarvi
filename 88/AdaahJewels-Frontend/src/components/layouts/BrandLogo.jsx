import { Link } from 'react-router-dom';

const BrandLogo = ({ light = false, compact = false, className = '' }) => (
  <Link
    to="/"
    className={`brand-lockup${light ? ' brand-lockup--light' : ''}${compact ? ' brand-lockup--compact' : ''} ${className}`.trim()}
    aria-label="SHINGARVI home"
  >
    <span className="brand-lockup__type">
      <img
        className="brand-lockup__full-image"
        src={light ? '/images/brand/shingarvi-lockup-light.png' : '/images/brand/shingarvi-lockup.png'}
        alt=""
        width="1244"
        height="213"
        decoding="async"
      />
      {!compact && <span className="brand-lockup__descriptor">Fine jewellery · Timeless by design</span>}
    </span>
  </Link>
);

export default BrandLogo;
