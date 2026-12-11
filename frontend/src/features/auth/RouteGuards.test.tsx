import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { AuthProvider, TOKEN_STORAGE_KEY } from "./AuthContext";
import { ProtectedRoute } from "./ProtectedRoute";
import { AdminRoute } from "./AdminRoute";

function makeJwt(role: "user" | "admin"): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: "11",
    role,
    exp: Math.floor(Date.now() / 1000) + 3600,
  })}.sig`;
}

function LoginProbe() {
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string; search?: string } } | null)?.from;
  return <p>Login page (from: {from ? `${from.pathname}${from.search ?? ""}` : "none"})</p>;
}

describe("Route guards", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("redirects anonymous users to /login and remembers the intended path", () => {
    render(
      <MemoryRouter initialEntries={["/stubs?tab=upcoming"]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginProbe />} />
            <Route
              path="/stubs"
              element={
                <ProtectedRoute>
                  <p>Stubs content</p>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText("Login page (from: /stubs?tab=upcoming)")).toBeInTheDocument();
    expect(screen.queryByText("Stubs content")).not.toBeInTheDocument();
  });

  it("renders ProtectedRoute children when authenticated", () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, makeJwt("user"));

    render(
      <MemoryRouter initialEntries={["/stubs"]}>
        <AuthProvider>
          <Routes>
            <Route
              path="/stubs"
              element={
                <ProtectedRoute>
                  <p>Stubs content</p>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText("Stubs content")).toBeInTheDocument();
  });

  it("shows staff-only notice to non-admin users on AdminRoute", () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, makeJwt("user"));

    render(
      <MemoryRouter initialEntries={["/stage-door"]}>
        <AuthProvider>
          <Routes>
            <Route
              path="/stage-door"
              element={
                <AdminRoute>
                  <p>Secret run-sheet</p>
                </AdminRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/stage door is staff only/i)).toBeInTheDocument();
    expect(screen.queryByText("Secret run-sheet")).not.toBeInTheDocument();
  });

  it("renders AdminRoute children for admin role", () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, makeJwt("admin"));

    render(
      <MemoryRouter initialEntries={["/stage-door"]}>
        <AuthProvider>
          <Routes>
            <Route
              path="/stage-door"
              element={
                <AdminRoute>
                  <p>Secret run-sheet</p>
                </AdminRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText("Secret run-sheet")).toBeInTheDocument();
  });
});
