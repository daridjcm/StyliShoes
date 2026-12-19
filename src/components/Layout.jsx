import { ROUTES } from '../routes.js';

export const LOGO = '/src/images/logo/stylishoes-imagotype.svg';

const primaryLinks = [
  { href: ROUTES.home, label: 'Home' },
  { href: ROUTES.about, label: 'About Us' },
  { href: ROUTES.products, label: 'Products' },
  { href: ROUTES.contact, label: 'Contact' },
];

export function Footer() {
  return (
    <footer>
      <p>&copy; StyliShoes - {new Date().getFullYear()}</p>
      <a href={ROUTES.terms}>
        <i className="fa-solid fa-file-lines" aria-hidden="true" /> Terms and Conditions
      </a>
    </footer>
  );
}

/** Cabecera: marca, navegación principal y zona de acciones. Sin migas de pan ni enlaces de acceso. */
export function SiteHeader({ children }) {
  const path = window.location.pathname.replace(/\/+$/, '') || ROUTES.home;

  return (
    <header className="site-header">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="header-container">
        <a className="header-brand" href={ROUTES.home} aria-label="StyliShoes home">
          <img src={LOGO} alt="" id="logo" />
        </a>
        <nav className="primary-nav" aria-label="Main navigation">
          <ul>
            {primaryLinks.map(({ href, label }) => (
              <li key={href}>
                <a href={href} aria-current={href === path ? 'page' : undefined}>{label}</a>
              </li>
            ))}
          </ul>
        </nav>
        {children && <div className="header-actions">{children}</div>}
      </div>
    </header>
  );
}
