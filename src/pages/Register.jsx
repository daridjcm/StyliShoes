import Breadcrumb from '../components/Breadcrumb.jsx';
import { Footer, SiteHeader } from '../components/Layout.jsx';
import { Field, TermsCheck, formValues } from '../components/FormFields.jsx';
import { ROUTES, navigate } from '../routes.js';
import { describeError, register } from '../services/api.js';

async function handleSubmit(event) {
  event.preventDefault();
  try {
    const { message } = await register(formValues(event.currentTarget));
    alert(message);
    navigate(ROUTES.login);
  } catch (error) {
    alert(describeError(error));
  }
}

export default function RegisterPage() {
  return (
    <>
      <SiteHeader />
      <Breadcrumb page="Register" />
      <main id="main-content">
        <section>
          <form className="form" onSubmit={handleSubmit}>
            <h1 className="form-title">Register</h1>
            <Field id="inputName" label="Name" type="text" name="name" autoComplete="given-name" required />
            <Field id="inputLastName" label="Last Name" type="text" name="lastname" autoComplete="family-name" required />
            <Field id="inputUsername" label="Username" type="text" name="username" autoComplete="username" required />
            <Field id="inputEmail" label="Email address" type="email" name="email" autoComplete="email" required />
            <Field id="inputPassword" label="Password" type="password" name="password" autoComplete="new-password" required />
            <TermsCheck />
            <button type="submit" id="btn-register">
              Register <i className="fa-solid fa-user-plus" aria-hidden="true" />
            </button>
            <a href={ROUTES.login} className="link">Already have an account? Login</a>
          </form>
        </section>
      </main>
      <Footer />
    </>
  );
}
