import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

export default function Footer() {
  const { status, user } = useAuth();
  const signedIn = status === 'authenticated';

  return (
    <footer className="site-footer">
      <div className="container site-footer__grid">
        <div>
          <p className="site-footer__brand">Aicolate</p>
          <p className="site-footer__blurb">
            Considered clothing, shoes and accessories, with a Style Assistant that builds outfits around your budget.
          </p>
        </div>
        <nav aria-label="Shop">
          <h2 className="eyebrow">Shop</h2>
          <ul>
            <li><Link to="/products">All products</Link></li>
            <li><Link to="/outfit-finder">Outfit Finder</Link></li>
            {user?.role !== 'ADMIN' && <li><Link to="/cart">Cart</Link></li>}
          </ul>
        </nav>
        <nav aria-label="Account">
          <h2 className="eyebrow">Account</h2>
          <ul>
            {signedIn ? (
              <>
                {user.role === 'ADMIN' ? <li><Link to="/admin">Admin dashboard</Link></li> : <li><Link to="/orders">Orders</Link></li>}
                <li><Link to="/profile">Profile</Link></li>
              </>
            ) : (
              <>
                <li><Link to="/login">Log in</Link></li>
                <li><Link to="/register">Create an account</Link></li>
              </>
            )}
          </ul>
        </nav>
      </div>
      <div className="site-footer__wordmark text-outline text-outline--light" aria-hidden="true">Aicolate</div>
      <div className="container site-footer__bottom">
        <p>© {new Date().getFullYear()} Aicolate</p>
        <p>A university mock project, not a real store.</p>
      </div>
    </footer>
  );
}