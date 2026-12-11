import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { AppRoutes } from "@/AppRoutes";
import { TOKEN_STORAGE_KEY } from "@/features/auth/AuthContext";

function makeJwt(role: "user" | "admin"): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: "11",
    role,
    exp: Math.floor(Date.now() / 1000) + 3600,
  })}.sig`;
}

describe("AppShell navigation, locked landing, and 404", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("shows Log in, Get on the list, and papered-over wall to anonymous visitors", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(screen.getAllByRole("link", { name: /log in/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole("link", { name: /get on the list/i }).length).toBeGreaterThanOrEqual(
      1,
    );
    expect(screen.queryByRole("link", { name: /the wall/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /stub drawer/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /stage door/i })).not.toBeInTheDocument();
    expect(screen.getByText(/show your id to see what's on/i)).toBeInTheDocument();
  });

  it("shows The Wall, Stub Drawer, and Log out for signed-in users without Stage Door", () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, makeJwt("user"));

    render(
      <MemoryRouter initialEntries={["/wall"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(screen.getAllByRole("link", { name: /the wall/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole("link", { name: /stub drawer/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole("button", { name: /log out/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole("link", { name: /stage door/i })).not.toBeInTheDocument();
  });

  it("additionally shows Stage Door link for admins", () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, makeJwt("admin"));

    render(
      <MemoryRouter initialEntries={["/wall"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(screen.getAllByRole("link", { name: /stage door/i }).length).toBeGreaterThanOrEqual(1);
  });

  it("renders a clerk-voice 404 page with a link home on unknown paths", () => {
    render(
      <MemoryRouter initialEntries={["/no-such-alley"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: /404|nothing pasted here/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /back to/i })).toHaveAttribute("href", "/");
  });
});
