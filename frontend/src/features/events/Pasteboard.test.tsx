import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, TOKEN_STORAGE_KEY } from "@/features/auth/AuthContext";
import type { EventRead } from "@/lib/api";
import { server } from "@/mocks/server";
import { WallPage } from "./WallPage";

function makeJwt(): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub: "1",
    role: "user",
    exp: Math.floor(Date.now() / 1000) + 3600,
  })}.sig`;
}

function makeEvent(overrides: Partial<EventRead> = {}): EventRead {
  const event: EventRead = {
    id: 1,
    code: "JAZZ-01",
    name: "Midnight Brass Quartet",
    venue: "The Foundry",
    category: "concert",
    starts_at: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    ticket_price: "1499.00",
    total_seats: 80,
    seats_available: 32,
    created_at: new Date().toISOString(),
    is_sold_out: false,
    has_started: false,
    ...overrides,
  };
  return {
    ...event,
    is_sold_out: overrides.is_sold_out ?? event.seats_available <= 0,
    has_started: overrides.has_started ?? new Date(event.starts_at).getTime() <= Date.now(),
  };
}

function searchPage(items: EventRead[], total = items.length) {
  return { items, total, page: 1, page_size: 10 };
}

function UrlProbe() {
  const loc = useLocation();
  return <output data-testid="url-probe">{`${loc.pathname}${loc.search}`}</output>;
}

function renderWallWithUrl(initialUrl = "/wall") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialUrl]}>
        <AuthProvider>
          <Routes>
            <Route
              path="/wall"
              element={
                <>
                  <UrlProbe />
                  <WallPage />
                </>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Pasteboard search and filters", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(TOKEN_STORAGE_KEY, makeJwt());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("debounces search input by 300ms, calls /api/events/search, and falls back to /api/events when cleared", async () => {
    let listCalls = 0;
    const searchUrls: string[] = [];

    server.use(
      http.get("*/api/events", () => {
        listCalls += 1;
        return HttpResponse.json({ items: [makeEvent()], total: 1, page: 1, page_size: 10 });
      }),
      http.get("*/api/events/search", ({ request }) => {
        searchUrls.push(request.url);
        return HttpResponse.json(searchPage([makeEvent({ id: 2, name: "Velvet Jazz Trio" })]));
      }),
    );

    renderWallWithUrl();
    await waitFor(
      () => {
        expect(screen.getByRole("heading", { name: "Midnight Brass Quartet" })).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
    expect(listCalls).toBe(1);

    vi.useFakeTimers({ shouldAdvanceTime: true });
    const searchInput = screen.getByLabelText(/look for a show/i);
    fireEvent.change(searchInput, { target: { value: "jazz" } });

    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(searchUrls).toHaveLength(0);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60);
    });
    vi.useRealTimers();

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Velvet Jazz Trio" })).toBeInTheDocument();
    });
    expect(searchUrls[0]).toContain("q=jazz");
    expect(screen.getByTestId("url-probe")).toHaveTextContent("/wall?q=jazz");

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /clear all/i }));

    await waitFor(
      () => {
        expect(screen.getByRole("heading", { name: "Midnight Brass Quartet" })).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
    expect(listCalls).toBe(2);
    expect(screen.getByTestId("url-probe")).toHaveTextContent(/^\/wall$/);
  });

  it("supports category tape radiogroup with arrow-key navigation and aria-checked", async () => {
    const user = userEvent.setup();
    const categoriesSeen: Array<string | null> = [];

    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({ items: [makeEvent()], total: 1, page: 1, page_size: 10 }),
      ),
      http.get("*/api/events/search", ({ request }) => {
        categoriesSeen.push(new URL(request.url).searchParams.get("category"));
        return HttpResponse.json(searchPage([makeEvent()]));
      }),
    );

    renderWallWithUrl();
    await waitFor(() => {
      expect(screen.getByRole("radiogroup", { name: /category/i })).toBeInTheDocument();
    });

    const allTab = screen.getByRole("radio", { name: /all/i });
    expect(allTab).toHaveAttribute("aria-checked", "true");

    allTab.focus();
    await user.keyboard("{ArrowRight}");

    const concertTab = screen.getByRole("radio", { name: /concert/i });
    expect(concertTab).toHaveFocus();
    expect(concertTab).toHaveAttribute("aria-checked", "true");
    expect(allTab).toHaveAttribute("aria-checked", "false");

    await waitFor(() => {
      expect(categoriesSeen).toContain("concert");
    });
    expect(screen.getByTestId("url-probe")).toHaveTextContent("category=concert");
  });

  it("uses neutral unselected category options and category identity on the selected option", async () => {
    const user = userEvent.setup();
    renderWallWithUrl();
    const group = await screen.findByRole("radiogroup", { name: /category/i });
    const all = screen.getByRole("radio", { name: /all/i });
    const concert = screen.getByRole("radio", { name: /concert/i });
    const conference = screen.getByRole("radio", { name: /conference/i });
    const sports = screen.getByRole("radio", { name: /sports/i });
    const theatre = screen.getByRole("radio", { name: /theatre/i });

    expect(group).toBeInTheDocument();
    expect(
      [all, concert, conference, sports, theatre].filter(
        (option) => option.getAttribute("aria-checked") === "true",
      ),
    ).toHaveLength(1);
    expect(all).toHaveClass("bg-ink");
    expect(concert).toHaveClass("bg-paper");
    expect(conference).toHaveClass("bg-paper");
    expect(sports).toHaveClass("bg-paper");
    expect(theatre).toHaveClass("bg-paper");
    expect(concert.querySelector("[data-category-marker]")).toHaveTextContent("♫");
    expect(conference.querySelector("[data-category-marker]")).toHaveTextContent("▤");
    expect(sports.querySelector("[data-category-marker]")).toHaveTextContent("◆");
    expect(theatre.querySelector("[data-category-marker]")).toHaveTextContent("✦");

    await user.click(concert);
    expect(concert).toHaveAttribute("aria-checked", "true");
    expect(concert).toHaveClass("bg-vermilion");
    expect(concert).toHaveClass("border-[3px]");
    expect(concert).toHaveClass("text-ink");
    expect(all).toHaveAttribute("aria-checked", "false");
  });

  it("validates invalid price and date ranges inline without calling the API", async () => {
    const user = userEvent.setup();
    let searchCalls = 0;

    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({ items: [makeEvent()], total: 1, page: 1, page_size: 10 }),
      ),
      http.get("*/api/events/search", () => {
        searchCalls += 1;
        return HttpResponse.json(searchPage([]));
      }),
    );

    renderWallWithUrl();
    await user.click(await screen.findByRole("button", { name: /more filters/i }));
    await waitFor(() => {
      expect(screen.getByLabelText(/min price/i)).toBeInTheDocument();
    });

    const minInput = screen.getByLabelText(/min price/i);
    const maxInput = screen.getByLabelText(/max price/i);
    fireEvent.change(maxInput, { target: { value: "500" } });
    const callsBeforeInvalidPrice = searchCalls;
    fireEvent.change(minInput, { target: { value: "2000" } });

    expect(screen.getByRole("alert")).toHaveTextContent(/min price/i);
    expect(searchCalls).toBe(callsBeforeInvalidPrice);

    await user.clear(minInput);
    await user.clear(maxInput);

    const fromInput = screen.getByLabelText(/from date/i);
    const toInput = screen.getByLabelText(/to date/i);
    fireEvent.change(toInput, { target: { value: "2026-12-10" } });
    const callsBeforeInvalidDate = searchCalls;
    fireEvent.change(fromInput, { target: { value: "2026-12-20" } });

    expect(screen.getByRole("alert")).toHaveTextContent(/from date/i);
    expect(searchCalls).toBe(callsBeforeInvalidDate);
  });

  it("uses accessible dual price thumbs bounded by event prices and synced to number inputs", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({
          items: [
            makeEvent({ id: 1, ticket_price: "450.00" }),
            makeEvent({ id: 2, ticket_price: "12500.00" }),
          ],
          total: 2,
          page: 1,
          page_size: 10,
        }),
      ),
      http.get("*/api/events/search", () => HttpResponse.json(searchPage([]))),
    );

    renderWallWithUrl();
    await user.click(await screen.findByRole("button", { name: /more filters/i }));
    const minThumb = await screen.findByRole("slider", { name: /minimum price/i });
    const maxThumb = screen.getByRole("slider", { name: /maximum price/i });
    await waitFor(() => expect(minThumb).toHaveAttribute("min", "450"));
    expect(minThumb).toHaveAttribute("max", "12500");
    expect(maxThumb).toHaveAttribute("aria-valuetext");

    const minInput = screen.getByLabelText(/min price/i);
    fireEvent.change(minInput, { target: { value: "1000" } });
    expect(minThumb).toHaveValue("1000");
    expect(screen.getByTestId("url-probe")).toHaveTextContent("min_price=1000");

    minThumb.focus();
    await user.keyboard("{ArrowRight}");
    expect(minThumb).toHaveValue("1050");
  });

  it("renders quick date chips, venue filter, active filter slips, and no-results one-click clear", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({ items: [makeEvent()], total: 1, page: 1, page_size: 10 }),
      ),
      http.get("*/api/events/search", () => HttpResponse.json(searchPage([]))),
    );

    renderWallWithUrl();
    await user.click(await screen.findByRole("button", { name: /more filters/i }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /tonight/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /tonight/i }));

    await waitFor(() => {
      expect(screen.getByText(/no matching bills in this stack/i)).toBeInTheDocument();
    });

    expect(screen.getByRole("button", { name: /remove filter: from/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /clear filters/i }));
    await waitFor(
      () => {
        expect(screen.getByRole("heading", { name: "Midnight Brass Quartet" })).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
  });

  it("opens Pasteboard as an accessible dialog on mobile and closes on Escape", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({ items: [makeEvent()], total: 1, page: 1, page_size: 10 }),
      ),
      http.get("*/api/events/search", () => HttpResponse.json(searchPage([makeEvent()]))),
    );

    renderWallWithUrl();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /^filters/i })).toBeInTheDocument();
    });

    const trigger = screen.getByRole("button", { name: /^filters/i });
    await user.click(trigger);

    const dialog = screen.getByRole("dialog", { name: /filters/i });
    expect(dialog).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: /filters/i })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("keeps desktop controls compact and places announced count beside removable slips", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({ items: [makeEvent()], total: 1, page: 1, page_size: 10 }),
      ),
      http.get("*/api/events/search", () => HttpResponse.json(searchPage([makeEvent()]))),
    );

    renderWallWithUrl();
    await screen.findByRole("heading", { name: "Midnight Brass Quartet" });
    expect(screen.getByRole("button", { name: /more filters/i })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.queryByLabelText(/venue/i)).not.toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: /category/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /more filters/i }));
    expect(screen.getByRole("button", { name: /more filters/i })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByLabelText(/venue/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/min price/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /tonight/i }));
    const slip = await screen.findByRole("button", { name: /remove filter: from/i });
    const wallCount = await screen.findByText(/1 bill on the wall/i);
    expect(slip.parentElement?.parentElement).toContainElement(wallCount);
  });

  it("paginates filtered events, appends results, and resets to page one on filter change", async () => {
    const user = userEvent.setup();
    const searchRequests: URL[] = [];
    server.use(
      http.get("*/api/events", () =>
        HttpResponse.json({ items: [makeEvent()], total: 1, page: 1, page_size: 10 }),
      ),
      http.get("*/api/events/search", ({ request }) => {
        const url = new URL(request.url);
        searchRequests.push(url);
        const category = url.searchParams.get("category");
        const page = Number(url.searchParams.get("page"));
        const event =
          category === "theatre"
            ? makeEvent({ id: 30, name: "Theatre Result", category: "theatre" })
            : page === 1
              ? makeEvent({ id: 20, name: "Filtered First" })
              : makeEvent({ id: 21, name: "Filtered Second" });
        return HttpResponse.json({ items: [event], total: 12, page, page_size: 1 });
      }),
    );

    renderWallWithUrl();
    await screen.findByRole("heading", { name: "Midnight Brass Quartet" });
    await user.click(screen.getByRole("radio", { name: /concert/i }));
    await screen.findByRole("heading", { name: "Filtered First" });
    expect(await screen.findByText(/12 bills on the wall/i)).toBeInTheDocument();
    expect(searchRequests[0]?.searchParams.get("page")).toBe("1");

    await user.click(screen.getByRole("button", { name: /paste up more/i }));
    await screen.findByRole("heading", { name: "Filtered Second" });
    expect(searchRequests[1]?.searchParams.get("page")).toBe("2");

    await user.click(screen.getByRole("radio", { name: /theatre/i }));
    await screen.findByRole("heading", { name: "Theatre Result" });
    expect(searchRequests.at(-1)?.searchParams.get("page")).toBe("1");
    expect(screen.getByTestId("url-probe")).toHaveTextContent("category=theatre");
  });
});
