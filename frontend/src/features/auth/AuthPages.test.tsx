import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse, delay } from "msw";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { AuthProvider, TOKEN_STORAGE_KEY } from "./AuthContext";
import { LoginPage } from "./LoginPage";
import { RegisterPage } from "./RegisterPage";
import { ProtectedRoute } from "./ProtectedRoute";
import { server } from "@/mocks/server";

function makeJwt(role: "user" | "admin" = "user"): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: "99",
    role,
    exp: Math.floor(Date.now() / 1000) + 3600,
  })}.sig`;
}

function LocationProbe({ label }: { label: string }) {
  const loc = useLocation();
  return (
    <p>
      {label}: {loc.pathname}
      {loc.search}
    </p>
  );
}

describe("RegisterPage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("shows inline Zod errors on blur/submit for invalid fields", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/register"]}>
        <AuthProvider>
          <RegisterPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    const nameInput = screen.getByLabelText(/^name$/i);
    const emailInput = screen.getByLabelText(/^email$/i);
    const passwordInput = screen.getByLabelText(/^password$/i);

    await user.click(nameInput);
    await user.tab();
    await user.type(emailInput, "not-an-email");
    await user.tab();
    await user.type(passwordInput, "short");
    await user.tab();

    await waitFor(() => {
      expect(nameInput).toBeInvalid();
      expect(emailInput).toBeInvalid();
      expect(passwordInput).toBeInvalid();
    });
    expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(3);
  });

  it("registers, auto-logs in, stores token, and redirects to /wall", async () => {
    const user = userEvent.setup();
    const token = makeJwt("user");
    let registeredBody: unknown = null;
    let loginCalled = 0;

    server.use(
      http.post("*/api/auth/register", async ({ request }) => {
        registeredBody = await request.json();
        return HttpResponse.json(
          {
            id: 99,
            email: "ada@example.com",
            full_name: "Ada Lovelace",
            role: "user",
            created_at: new Date().toISOString(),
          },
          { status: 201 },
        );
      }),
      http.post("*/api/auth/login", () => {
        loginCalled += 1;
        return HttpResponse.json({ access_token: token, token_type: "bearer" });
      }),
    );

    render(
      <MemoryRouter initialEntries={["/register"]}>
        <AuthProvider>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/wall" element={<LocationProbe label="Wall" />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/^name$/i), "Ada Lovelace");
    await user.type(screen.getByLabelText(/^email$/i), "ada@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "supersecret123");
    await user.click(screen.getByRole("button", { name: /get on the list/i }));

    await waitFor(() => {
      expect(screen.getByText("Wall: /wall")).toBeInTheDocument();
    });
    expect(loginCalled).toBe(1);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe(token);
    expect(registeredBody).toEqual({
      full_name: "Ada Lovelace",
      email: "ada@example.com",
      password: "supersecret123",
    });
  });

  it("maps 409 conflict to the email field", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/api/auth/register", () =>
        HttpResponse.json({ detail: "Email already registered" }, { status: 409 }),
      ),
    );

    render(
      <MemoryRouter initialEntries={["/register"]}>
        <AuthProvider>
          <RegisterPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/^name$/i), "Ada Lovelace");
    await user.type(screen.getByLabelText(/^email$/i), "ada@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "supersecret123");
    await user.click(screen.getByRole("button", { name: /get on the list/i }));

    const emailInput = screen.getByLabelText(/^email$/i);
    await waitFor(() => {
      expect(emailInput).toHaveAccessibleDescription(/that email's already on the list/i);
    });
  });

  it("maps FastAPI 422 detail errors onto matching fields", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/api/auth/register", () =>
        HttpResponse.json(
          {
            detail: [
              { loc: ["body", "password"], msg: "Password is too common" },
              { loc: ["body", "full_name"], msg: "Name cannot be blank" },
            ],
          },
          { status: 422 },
        ),
      ),
    );

    render(
      <MemoryRouter initialEntries={["/register"]}>
        <AuthProvider>
          <RegisterPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/^name$/i), "Ada");
    await user.type(screen.getByLabelText(/^email$/i), "ada@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "password123");
    await user.click(screen.getByRole("button", { name: /get on the list/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/^password$/i)).toHaveAccessibleDescription(
        /password is too common/i,
      );
      expect(screen.getByLabelText(/^name$/i)).toHaveAccessibleDescription(/name cannot be blank/i);
    });
  });

  it("shows a form-level alert on network failure", async () => {
    const user = userEvent.setup();
    server.use(http.post("*/api/auth/register", () => HttpResponse.error()));

    render(
      <MemoryRouter initialEntries={["/register"]}>
        <AuthProvider>
          <RegisterPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/^name$/i), "Ada Lovelace");
    await user.type(screen.getByLabelText(/^email$/i), "ada@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "supersecret123");
    await user.click(screen.getByRole("button", { name: /get on the list/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/box office unreachable|network|try again/i);
    });
  });
});

describe("LoginPage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("stores token and redirects to the originally requested path", async () => {
    const user = userEvent.setup();
    const token = makeJwt("user");

    server.use(
      http.post("*/api/auth/login", () =>
        HttpResponse.json({ access_token: token, token_type: "bearer" }),
      ),
    );

    render(
      <MemoryRouter initialEntries={["/stubs?filter=upcoming"]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/stubs"
              element={
                <ProtectedRoute>
                  <LocationProbe label="Stubs" />
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/^email$/i), "ada@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "supersecret123");
    await user.click(screen.getByRole("button", { name: /log in/i }));

    await waitFor(() => {
      expect(screen.getByText("Stubs: /stubs?filter=upcoming")).toBeInTheDocument();
    });
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe(token);
  });

  it("shows one generic message on 401 without revealing email vs password", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/api/auth/login", () =>
        HttpResponse.json({ detail: "Invalid email or password" }, { status: 401 }),
      ),
    );

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/^email$/i), "ada@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "wrongpassword");
    await user.click(screen.getByRole("button", { name: /log in/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/name or password doesn't match/i);
    });
  });

  it("disables submit with loading label while pending and prevents double submit", async () => {
    const user = userEvent.setup();
    let calls = 0;
    server.use(
      http.post("*/api/auth/login", async () => {
        calls += 1;
        await delay(120);
        return HttpResponse.json({ access_token: makeJwt("user"), token_type: "bearer" });
      }),
    );

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/wall" element={<LocationProbe label="Wall" />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/^email$/i), "ada@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "supersecret123");

    const submit = screen.getByRole("button", { name: /log in/i });
    await user.click(submit);

    const pendingBtn = screen.getByRole("button", { name: /checking id|signing in|logging in/i });
    expect(pendingBtn).toBeDisabled();
    await user.click(pendingBtn);

    await waitFor(() => {
      expect(screen.getByText("Wall: /wall")).toBeInTheDocument();
    });
    expect(calls).toBe(1);
  });

  it("provides a keyboard-accessible password show/hide toggle that is announced", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    const passwordInput = screen.getByLabelText(/^password$/i);
    expect(passwordInput).toHaveAttribute("type", "password");

    const toggle = screen.getByRole("button", { name: /show password/i });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    toggle.focus();
    await user.keyboard("{Enter}");

    expect(passwordInput).toHaveAttribute("type", "text");
    const hideToggle = screen.getByRole("button", { name: /hide password/i });
    expect(hideToggle).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/password shown/i)).toBeInTheDocument();
  });
});
