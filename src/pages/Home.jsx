import AuthLinks from '../components/AuthLinks.jsx';
import { Footer, LOGO, SiteHeader } from '../components/Layout.jsx';
import { ROUTES, navigate } from '../routes.js';

const services = [
  { icon: 'fa-globe icon-primary', title: 'International Shipping', text: 'We deliver worldwide with secure and fast shipping options.' },
  { icon: 'fa-headset icon-primary', title: '24/7 Customer Support', text: 'Our team is here for you at any time.' },
  { icon: 'fa-truck-fast icon-primary', title: 'Easy Returns', text: 'Hassle-free returns and exchanges within 30 days.' },
  { icon: 'fa-trophy icon-trophy', title: 'Loyalty Rewards', text: 'Earn points with every purchase.' }
];

export default function HomePage() {
  return (
    <>
      <SiteHeader><AuthLinks /></SiteHeader>
      <main id="main-content">
        <section id="hero">
          <div id="container-hero">
            <img src={LOGO} alt="StyliShoes" id="logo-hero" />
            <h2>Shoes designed for lovers of fashion!</h2>
            <h3>Providing the best shoes for your style.</h3>
            <div id="btn">
              <button type="button" className="btn" onClick={() => navigate(ROUTES.products)}>
                See Products <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => navigate(ROUTES.about)}>
                Learn more about us <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
        <hr />
        <section id="services">
          <h2>Our Services</h2>
          <div className="services-wrapper">
            <div className="services-intro">
              <h3>We give you a better experience in the store</h3>
              <p>Lorem ipsum dolor sit amet consectetur adipisicing elit. Fugit exercitationem error repudiandae similique modi ipsam dicta?</p>
            </div>
            <div className="services-grid">
              {services.map(({ icon, title, text }) => (
                <div className="service-card" key={title}>
                  <p className="service-title"><i className={`fa-solid ${icon} fa-2xl`} aria-hidden="true" />{title}</p>
                  <p>{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
