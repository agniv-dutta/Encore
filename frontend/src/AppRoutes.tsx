import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { KitPage } from "./components/KitPage";
import { NotFoundPage } from "./components/NotFoundPage";
import { AdminRoute } from "./features/auth/AdminRoute";
import { StageDoorPage } from "./features/admin/StageDoorPage";
import { AuthProvider, useAuth } from "./features/auth/AuthContext";
import { LoginPage } from "./features/auth/LoginPage";
import { ProtectedRoute } from "./features/auth/ProtectedRoute";
import { RegisterPage } from "./features/auth/RegisterPage";
import { StubDrawerPage } from "./features/bookings/StubDrawerPage";
import { LockedLandingPage } from "./features/events/LockedLandingPage";
import { WallPage } from "./features/events/WallPage";
import { registerUnauthorizedHandler } from "./lib/api";

function HomeGate() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <Navigate to="/wall" replace />;
  }
  return <LockedLandingPage />;
}

function UnauthorizedSync() {
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      logout();
      queryClient.clear();
      void navigate("/login", { replace: true });
    });
    return () => registerUnauthorizedHandler(null);
  }, [logout, queryClient, navigate]);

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
                  <StageDoorPage />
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
