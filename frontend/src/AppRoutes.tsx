import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { KitPage } from "./components/KitPage";
import { NotFoundPage } from "./components/NotFoundPage";
import { AdminRoute } from "./features/auth/AdminRoute";
import { AuthProvider, useAuth } from "./features/auth/AuthContext";
import { ProtectedRoute } from "./features/auth/ProtectedRoute";
import { LockedLandingPage } from "./features/events/LockedLandingPage";

function HomeGate() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <Navigate to="/wall" replace />;
  }
  return <LockedLandingPage />;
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
        <AppShell>
          <Routes>
            <Route path="/" element={<HomeGate />} />
            <Route path="/login" element={<section><h2>Log in</h2></section>} />
            <Route path="/register" element={<section><h2>Get on the list</h2></section>} />
            <Route
              path="/wall"
              element={
                <ProtectedRoute>
                  <section>
                    <h2>The Wall</h2>
                  </section>
                </ProtectedRoute>
              }
            />
            <Route
              path="/stubs"
              element={
                <ProtectedRoute>
                  <section>
                    <h2>Stub Drawer</h2>
                  </section>
                </ProtectedRoute>
              }
            />
            <Route
              path="/stage-door"
              element={
                <AdminRoute>
                  <section>
                    <h2>Stage Door</h2>
                  </section>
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
