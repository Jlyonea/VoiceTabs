import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthProvider';
import { isDemoMode } from '../../lib/supabase';

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { session, isAdmin, signOut } = useAuth();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  async function handleSignOut() {
    await signOut();
    navigate('/');
  }

  const linkClass = ({ isActive }: { isActive: boolean }) => `nav-link${isActive ? ' active' : ''}`;

  return (
    <header className="site-header">
      <nav className="navbar navbar-expand-md" aria-label="Menu principal">
        <div className="container">
          <Link to="/" className="navbar-brand brand">
            <span className="brand-mark" aria-hidden="true">
              ♪
            </span>
            Voice<span className="text-brand">Tabs</span>
          </Link>
          <button
            className="navbar-toggler"
            type="button"
            aria-controls="main-menu"
            aria-expanded={open}
            aria-label="Abrir menu"
            onClick={() => setOpen((value) => !value)}
          >
            <span className="navbar-toggler-icon" />
          </button>
          <div id="main-menu" className={`collapse navbar-collapse${open ? ' show' : ''}`}>
            <ul className="navbar-nav me-auto">
              <li className="nav-item">
                <NavLink to="/" end className={linkClass}>
                  Músicas
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink to="/afinador" className={linkClass}>
                  Afinador de voz
                </NavLink>
              </li>
            </ul>
            {!isDemoMode && (
              <div className="d-flex flex-wrap gap-2">
                {session ? (
                  <>
                    {isAdmin && (
                      <NavLink to="/admin" className="btn btn-sm btn-outline-brand">
                        Admin
                      </NavLink>
                    )}
                    <NavLink to="/minha-conta" className="btn btn-sm btn-outline-secondary">
                      Minha conta
                    </NavLink>
                    <button type="button" className="btn btn-sm btn-link link-secondary" onClick={handleSignOut}>
                      Sair
                    </button>
                  </>
                ) : (
                  <>
                    <NavLink to="/entrar" className="btn btn-sm btn-outline-secondary">
                      Entrar
                    </NavLink>
                    <NavLink to="/cadastro" className="btn btn-sm btn-brand">
                      Criar conta
                    </NavLink>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}
