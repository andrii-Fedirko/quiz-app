import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";

export default function AppShell() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    try {
      await signOut();
      navigate("/");
    } catch (error) {
      console.error("Could not sign out", error);
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link className="brand" to="/" aria-label="Quizly — каталог">
            <span className="brand-mark">Q</span>
            <span>quizly</span>
          </Link>
          <nav className="main-nav" aria-label="Головна навігація">
            <NavLink to="/" end>
              Каталог
            </NavLink>
            {user && <NavLink to="/me">Мій простір</NavLink>}
          </nav>
          <div className="topbar-actions">
            {user ? (
              <>
                <Link className="button button-primary button-small" to="/quizzes/new">
                  Створити квіз
                </Link>
                <button className="avatar-button" onClick={handleSignOut} title="Вийти">
                  {(user.user_metadata?.display_name as string | undefined)?.[0] ??
                    user.email?.[0] ??
                    "U"}
                </button>
              </>
            ) : (
              <Link className="button button-primary button-small" to="/auth">
                Увійти
              </Link>
            )}
          </div>
        </div>
      </header>
      <Outlet />
      <footer className="site-footer">
        <span className="brand-mark brand-mark-small">Q</span>
        <span>Quizly · Навчайся граючи</span>
      </footer>
    </div>
  );
}
