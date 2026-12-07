import { useEffect, useState } from 'react';
import AdminDashboard from '../components/AdminDashboard.jsx';
import PurchaseHistory from '../components/PurchaseHistory.jsx';
import { Footer } from '../components/Layout.jsx';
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
      <a href={ROUTES.home} style={{ margin: 30, display: 'flex', alignItems: 'center', gap: 10 }}>
        <i className="fa-solid fa-arrow-left" style={{ height: 30, width: 30 }} aria-hidden="true" /> Back
      </a>
      <div id="dashboard">
        {user && (
          <>
            <button type="button" onClick={handleLogout} style={{ margin: '0 30px 20px' }}>
              <i className="fa-solid fa-right-to-bracket" aria-hidden="true" /> Log out
            </button>
            {user.isAdmin ? <AdminDashboard user={user} /> : <PurchaseHistory user={user} />}
          </>
        )}
      </div>
      <Footer />
    </>
  );
}
