import { useEffect, useState } from 'react';

export default function ProductThumb({ url, alt = '', name }) {
  const [broken, setBroken] = useState(false);

  useEffect(() => setBroken(false), [url]);

  if (!url || broken) return <span className="thumb-fallback" aria-hidden="true">{name?.charAt(0)}</span>;
  return <img src={url} alt={alt} width="600" height="800" loading="lazy" onError={() => setBroken(true)} />;
}