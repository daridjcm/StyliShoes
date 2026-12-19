import { ROUTES } from '../routes.js';

/** Migas de pan: franja independiente que se coloca debajo de la cabecera. */
export default function Breadcrumb({ page }) {
  return (
    <nav className="breadcrumb-bar" aria-label="Breadcrumb">
      <ol className="breadcrumb">
        <li className="breadcrumb-item">
          <a href={ROUTES.home}><i className="fa-solid fa-house" aria-hidden="true" /> Home</a>
        </li>
        <li className="breadcrumb-item active" aria-current="page">{page}</li>
      </ol>
    </nav>
  );
}
