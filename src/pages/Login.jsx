import { useEffect } from 'react';
import Breadcrumb from '../components/Breadcrumb.jsx';
import { Footer, SiteHeader } from '../components/Layout.jsx';
import { Field, TermsCheck, formValues } from '../components/FormFields.jsx';
import { ROUTES } from '../routes.js';
import { describeError, login } from '../services/api.js';
import { getUser } from '../services/session.js';

async function handleSubmit(event) {
  event.preventDefault();
  try {
    const { message } = await login(formValues(event.currentTarget));
    alert(message);
    window.location.replace(ROUTES.dashboard);
  } catch (error) {
    alert(describeError(error));
  }
}

export default function LoginPage() {
  useEffect(() => {
    let active = true;
    getUser().then((user) => {
      if (active && user) window.location.replace(ROUTES.dashboard);
    });
    return () => { active = false; };
  }, []);

  return (
    <>
      <SiteHeader />
      <Breadcrumb page="Login" />
      <main id="main-content">
        <section>
          <form className="form" onSubmit={handleSubmit}>
            <h1 className="form-title">Login</h1>
            <Field id="inputEmail" label="Email address" type="email" name="email" autoComplete="email" required />
            <Field id="inputPassword" label="Password" type="password" name="password" autoComplete="current-password" required />
            <TermsCheck />
            <button type="submit" id="btn-login">
              Login <i className="fa-solid fa-right-to-bracket" aria-hidden="true" />
            </button>
            <a href={ROUTES.register} className="link">Don&apos;t have an account? Register</a>
          </form>
        </section>
      </main>
      <Footer />
    </>
  );
}
