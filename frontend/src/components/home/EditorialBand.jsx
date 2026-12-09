import { ButtonLink } from '../ui/Button.jsx';

export default function EditorialBand() {
  return (
    <section className="band">
      <div className="container band__inner">
        <div>
          <p className="eyebrow">The Aicolate approach</p>
          <h2 className="band__title">
            A wardrobe built <span className="text-outline text-outline--light">around you</span>
          </h2>
        </div>
        <div className="band__copy">
          <p>
            Fewer, better pieces in a restrained palette. Tell the Style Assistant your budget, preferred style and occasion, and it assembles outfits from products that are in stock right now.
          </p>
          <p className="band__hint">The Outfit Finder is available to signed-in customers.</p>
          <ButtonLink to="/outfit-finder" variant="secondary" className="band__button">Try the Outfit Finder</ButtonLink>
        </div>
      </div>
    </section>
  );
}