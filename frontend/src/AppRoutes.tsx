import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { KitPage } from "./components/KitPage";
import { NotFoundPage } from "./components/NotFoundPage";
import { AdminRoute } from "./features/auth/AdminRoute";
import { AuthProvider, useAuth } from "./features/auth/AuthContext";
import { LoginPage } from "./features/auth/LoginPage";
import { ProtectedRoute } from "./features/auth/ProtectedRoute";
import { RegisterPage } from "./features/auth/RegisterPage";
import { StubDrawerPage } from "./features/bookings/StubDrawerPage";
import { LockedLandingPage } from "./features/events/LockedLandingPage";
import { WallPage } from "./features/events/WallPage";
import { ApiError, authApi, registerUnauthorizedHandler } from "./lib/api";

const StageDoorPage = lazy(() =>
  import("./features/admin/StageDoorPage").then((m) => ({ default: m.StageDoorPage })),
);

function HomeGate() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <Navigate to="/wall" replace />;
  }
  return <LockedLandingPage />;
}

function AuthSync() {
  const { token, syncUser, expireSession } = useAuth();

  useEffect(() => {
    if (!token) {
      return;
    }
    let active = true;
    authApi
      .me()
      .then((me) => {
        if (active) {
          syncUser({ id: String(me.id), role: me.role });
        }
      })
      .catch((err: unknown) => {
        if (active && err instanceof ApiError && err.status === 401) {
          expireSession();
        }
      });
    return () => {
      active = false;
    };
  }, [token, syncUser, expireSession]);

  return null;
}

function UnauthorizedSync() {
  const { expireSession } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      expireSession();
      queryClient.clear();
      void navigate("/login", { replace: true });
    });
    return () => registerUnauthorizedHandler(null);
  }, [expireSession, queryClient, navigate]);

  return null;
}

export function AppRoutes() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AuthSync />
        <UnauthorizedSync />
        <AppShell>
          <Routes>
            <Route path="/" element={<HomeGate />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route
              path="/wall"
              element={
                <ProtectedRoute>
                  <WallPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/stubs"
              element={
                <ProtectedRoute>
                  <StubDrawerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/stage-door"
              element={
                <AdminRoute>
                  <Suspense
                    fallback={
                      <p role="status" className="font-mono text-sm">
                        The clerk is unlocking the Stage Door…
                      </p>
                    }
                  >
                    <StageDoorPage />
                  </Suspense>
                </AdminRoute>
              }
            />
            {import.meta.env.DEV ? <Route path="/__kit" element={<KitPage />} /> : null}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AppShell>
      </AuthProvider>
    </QueryClientProvider>
  );
}
