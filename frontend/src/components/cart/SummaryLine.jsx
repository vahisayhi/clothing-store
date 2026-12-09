import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatPrice } from '../../utils/format.js';

export default function SummaryLine({ imageUrl, name, to, details, quantity, total, flag }) {
  const [broken, setBroken] = useState(false);

  return (
    <li className={`summary-line${flag ? ' has-problem' : ''}`}>
      <div className="summary-line__media">
        {imageUrl && !broken && <img src={imageUrl} alt="" width="120" height="160" loading="lazy" onError={() => setBroken(true)} />}
      </div>
      <div>
        <p className="summary-line__name">{to ? <Link to={to}>{name}</Link> : name}</p>
        <p className="summary-line__meta">{details}</p>
        <p className="summary-line__meta">Qty {quantity}</p>
        {flag && <p className="summary-line__flag">{flag}</p>}
      </div>
      <p className="summary-line__total">{formatPrice(total)}</p>
    </li>
  );
}