import { ROUTES } from '../routes.js';

/** Enlaces de acceso. Independientes de la navegación principal y del breadcrumb. */
export default function AuthLinks() {
  return (
    <>
      <a className="header-link" href={ROUTES.login}>
        Login <i className="fa-solid fa-right-to-bracket" aria-hidden="true" />
      </a>
      <a className="header-link" href={ROUTES.register}>
        Register <i className="fa-solid fa-user-plus" aria-hidden="true" />
      </a>
    </>
  );
}
