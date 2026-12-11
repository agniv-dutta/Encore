import { Link, NavLink, useNavigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "@/features/auth/AuthContext";

function navLinkClasses(isActive: boolean): string {
  return `focus-ring inline-flex min-h-[44px] items-center px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wider border-2 ${
    isActive
      ? "border-ink bg-ink text-paper"
      : "border-transparent text-ink hover:border-ink hover:bg-paper-deep"
  }`;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    void navigate("/login");
  }

  return (
    <div className="paper-grain min-h-screen bg-paper pb-20 text-ink sm:pb-8">
      <a
        href="#main-content"
        className="focus-ring sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:border-2 focus:border-ink focus:bg-paper focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-semibold"
      >
        Skip to content
      </a>

      <header className="border-b-4 border-ink bg-paper">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-baseline gap-3">
            <h1 className="overprint-title font-display text-4xl font-extrabold uppercase tracking-tight sm:text-5xl">
              <Link to={isAuthenticated ? "/wall" : "/"} className="focus-ring inline-block">
                Encore
              </Link>
            </h1>
            <span className="hidden font-serif text-base italic sm:inline">
              Printed bills &amp; box office stubs
            </span>
          </div>

          <nav aria-label="Primary" className="hidden items-center gap-2 sm:flex">
            {isAuthenticated ? (
              <>
                <NavLink to="/wall" className={({ isActive }) => navLinkClasses(isActive)}>
                  The Wall
                </NavLink>
                <NavLink to="/stubs" className={({ isActive }) => navLinkClasses(isActive)}>
                  Stub Drawer
                </NavLink>
                {isAdmin ? (
                  <NavLink to="/stage-door" className={({ isActive }) => navLinkClasses(isActive)}>
                    Stage Door
                  </NavLink>
                ) : null}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="focus-ring inline-flex min-h-[44px] items-center border-2 border-ink px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wider hover:bg-paper-deep"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={({ isActive }) => navLinkClasses(isActive)}>
                  Log in
                </NavLink>
                <NavLink
                  to="/register"
                  className={({ isActive }) =>
                    `focus-ring inline-flex min-h-[44px] items-center border-2 border-ink px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wider ${
                      isActive ? "bg-ink text-paper" : "bg-vermilion text-ink"
                    }`
                  }
                >
                  Get on the list
                </NavLink>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      <nav
        aria-label="Mobile"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t-2 border-ink bg-mustard px-2 py-1 shadow-[0_-2px_0_var(--ink)] sm:hidden"
      >
        {isAuthenticated ? (
          <>
            <NavLink to="/wall" className={({ isActive }) => navLinkClasses(isActive)}>
              The Wall
            </NavLink>
            <NavLink to="/stubs" className={({ isActive }) => navLinkClasses(isActive)}>
              Stub Drawer
            </NavLink>
            {isAdmin ? (
              <NavLink to="/stage-door" className={({ isActive }) => navLinkClasses(isActive)}>
                Stage Door
              </NavLink>
            ) : null}
            <button
              type="button"
              onClick={handleLogout}
              className="focus-ring inline-flex min-h-[44px] items-center px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wider"
            >
              Log out
            </button>
          </>
        ) : (
          <>
            <NavLink to="/login" className={({ isActive }) => navLinkClasses(isActive)}>
              Log in
            </NavLink>
            <NavLink to="/register" className={({ isActive }) => navLinkClasses(isActive)}>
              Get on the list
            </NavLink>
          </>
        )}
      </nav>
    </div>
  );
}
