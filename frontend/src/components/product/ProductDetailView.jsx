import { useState } from 'react';
import { defaultColor, galleryFor } from '../../utils/gallery.js';
import ReviewsSection from '../reviews/ReviewsSection.jsx';
import ProductGallery from './ProductGallery.jsx';
import ProductInfo from './ProductInfo.jsx';

export default function ProductDetailView({ product }) {
  const [color, setColor] = useState(() => defaultColor(product));
  const images = galleryFor(product.images, color);

  return (
    <>
      <div className="pdp">
        <ProductGallery key={`${product.id}:${color ?? ''}`} images={images} name={product.name} />
        <ProductInfo product={product} color={color} onColorChange={setColor} />
      </div>
      <ReviewsSection slug={product.slug} />
    </>
  );
}