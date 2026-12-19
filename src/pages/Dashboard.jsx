import { useEffect, useState } from 'react';
import AdminDashboard from '../components/AdminDashboard.jsx';
import Breadcrumb from '../components/Breadcrumb.jsx';
import PurchaseHistory from '../components/PurchaseHistory.jsx';
import { Footer, SiteHeader } from '../components/Layout.jsx';
import { ROUTES, navigate } from '../routes.js';
import { logout } from '../services/api.js';
import { getUser } from '../services/session.js';

export default function DashboardPage() {
  // undefined = cargando, null = sin sesión, objeto = usuario autenticado.
  const [user, setUser] = useState(undefined);

  useEffect(() => {
    let active = true;
    getUser().then((current) => {
      if (!active) return;
      if (!current) {
        alert("You don't have permission to access this page. Login to continue");
        navigate(ROUTES.login);
        return;
      }
      setUser(current);
    });
    return () => { active = false; };
  }, []);

  async function handleLogout() {
    try {
      await logout();
    } finally {
      navigate(ROUTES.home);
    }
  }

  return (
    <>
      {user && (
        <>
          <SiteHeader page="Dashboard">
            <a className="header-link" href={ROUTES.home}>
              <i className="fa-solid fa-arrow-left" aria-hidden="true" /> Back
            </a>
            <button type="button" className="btn btn-quiet btn-compact" onClick={handleLogout}>
              <i className="fa-solid fa-right-from-bracket" aria-hidden="true" /> Log out
            </button>
          </SiteHeader>
          <Breadcrumb page="Dashboard" />
          <main id="main-content">
            <div id="dashboard" className="page-container">
              {user.isAdmin ? <AdminDashboard user={user} /> : <PurchaseHistory user={user} />}
            </div>
          </main>
        </>
      )}
      <Footer />
    </>
  );
}
