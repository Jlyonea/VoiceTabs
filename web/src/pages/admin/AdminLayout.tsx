import { NavLink, Outlet } from 'react-router-dom';

export function AdminLayout() {
  const linkClass = ({ isActive }: { isActive: boolean }) => `nav-link${isActive ? ' active' : ''}`;
  return (
    <div className="admin-layout">
      <div className="d-flex flex-wrap align-items-center gap-3 mb-4">
        <h1 className="h4 mb-0">Administração</h1>
        <ul className="nav nav-pills">
          <li className="nav-item">
            <NavLink to="/admin" end className={linkClass}>
              Músicas
            </NavLink>
          </li>
          <li className="nav-item">
            <NavLink to="/admin/artistas" className={linkClass}>
              Artistas
            </NavLink>
          </li>
        </ul>
      </div>
      <Outlet />
    </div>
  );
}
