import { useState } from 'react';

export default function ProductGallery({ images, name }) {
  const [index, setIndex] = useState(0);
  const [broken, setBroken] = useState({});
  const current = images[index] ?? images[0];

  if (!current) {
    return (
      <div className="gallery">
        <div className="gallery__main gallery__main--empty" aria-hidden="true"><span>{name.charAt(0)}</span></div>
      </div>
    );
  }

  const markBroken = (id) => setBroken((state) => ({ ...state, [id]: true }));

  return (
    <div className="gallery">
      <div className="gallery__main">
        {broken[current.id] ? (
          <span className="gallery__missing" aria-hidden="true">{name.charAt(0)}</span>
        ) : (
          <img src={current.url} alt={current.altText || name} width="600" height="800" onError={() => markBroken(current.id)} />
        )}
      </div>
      {images.length > 1 && (
        <ul className="gallery__thumbs">
          {images.map((image, position) => (
            <li key={image.id}>
              <button
                type="button"
                className={`gallery__thumb${position === index ? ' is-active' : ''}`}
                aria-label={`Show image ${position + 1} of ${images.length}`}
                aria-current={position === index ? 'true' : undefined}
                onClick={() => setIndex(position)}
              >
                {broken[image.id] ? <span aria-hidden="true">{name.charAt(0)}</span> : <img src={image.url} alt="" loading="lazy" onError={() => markBroken(image.id)} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}