import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Home from "@/app/page";
import Providers from "@/components/Providers";
import { translations } from "@/lib/i18n";
import type { SearchHit } from "@/lib/types";

function makeHit(overrides: Partial<SearchHit> = {}): SearchHit {
  return {
    id: 1,
    absolute_url: "/opinion/1/roe-v-wade/",
    caseName: "Roe v. Wade",
    caseNameFull: "Jane Roe v. Henry Wade",
    citation: ["410 U.S. 113"],
    court_id: "scotus",
    court_citation_string: "U.S.",
    dateFiled: "1973-01-22",
    docket_id: 100,
    docketNumber: "70-18",
    judges: "Blackmun",
    precedential_status: "Published",
    snippet: "",
    status: "Published",
    suitNature: "Civil Rights",
    citeCount: 1000,
    cluster_id: 999,
    ...overrides,
  };
}

const queryPlaceholder = 'e.g. "first amendment" AND school';

function setupFetch(options?: {
  searchResults?: SearchHit[];
  searchOk?: boolean;
  countUrl?: string | null;
}) {
  const {
    searchResults = [makeHit()],
    searchOk = true,
    countUrl = null,
  } = options ?? {};

  global.fetch = jest.fn((input: string | URL | Request) => {
    const url = typeof input === "string" ? input : input.toString();

    if (url.includes("/api/courts")) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve([]),
      });
    }

    if (url.includes("/api/search")) {
      if (!searchOk) {
        return Promise.resolve({ ok: false, status: 500, json: () => Promise.resolve({}) });
      }
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            count: countUrl,
            next: null,
            previous: null,
            results: searchResults,
          }),
      });
    }

    if (countUrl && url === countUrl) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ count: 42 }),
      });
    }

    return Promise.reject(new Error(`Unexpected fetch: ${url}`));
  }) as jest.Mock;
}

describe("Home page", () => {
  beforeEach(() => {
    setupFetch();
    window.scrollTo = jest.fn();
  });

  afterEach(() => jest.clearAllMocks());

  it("renders the app title", () => {
    render(
      <Providers>
        <Home />
      </Providers>
    );
    expect(screen.getByText(translations.en.appTitle)).toBeInTheDocument();
  });

  it("runs search and displays results", async () => {
    render(
      <Providers>
        <Home />
      </Providers>
    );

    await userEvent.type(screen.getByPlaceholderText(queryPlaceholder), "roe v wade");
    await userEvent.click(screen.getByRole("button", { name: translations.en.search }));

    await waitFor(() => expect(screen.getByText("Roe v. Wade")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: /Show Search/i })).toBeInTheDocument();
  });

  it("filters out results with no usable title", async () => {
    setupFetch({
      searchResults: [
        makeHit(),
        makeHit({ id: 2, caseName: "", caseNameFull: "", case_name: "", case_name_full: "" }),
      ],
    });

    render(
      <Providers>
        <Home />
      </Providers>
    );

    await userEvent.type(screen.getByPlaceholderText(queryPlaceholder), "test");
    await userEvent.click(screen.getByRole("button", { name: translations.en.search }));

    await waitFor(() => expect(screen.getByText("Roe v. Wade")).toBeInTheDocument());
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });

  it("shows error when search fails", async () => {
    setupFetch({ searchOk: false });

    render(
      <Providers>
        <Home />
      </Providers>
    );

    await userEvent.type(screen.getByPlaceholderText(queryPlaceholder), "fail");
    await userEvent.click(screen.getByRole("button", { name: translations.en.search }));

    await waitFor(() =>
      expect(screen.getByText(/Search failed: 500 \(Internal Server Error\)/)).toBeInTheDocument()
    );
  });

  it("fetches total count when count URL is provided", async () => {
    const countUrl = "https://example.com/count";
    setupFetch({ countUrl });

    render(
      <Providers>
        <Home />
      </Providers>
    );

    await userEvent.type(screen.getByPlaceholderText(queryPlaceholder), "test");
    await userEvent.click(screen.getByRole("button", { name: translations.en.search }));

    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith(countUrl)
    );
    await waitFor(() =>
      expect(screen.getAllByText(/42 results/).length).toBeGreaterThan(0)
    );
  });

  it("opens detail panel when a result is clicked", async () => {
    global.fetch = jest.fn((input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/api/courts")) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (url.includes("/api/search")) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              count: null,
              next: null,
              previous: null,
              results: [makeHit()],
            }),
        });
      }
      if (url.includes("/api/cluster/999")) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              cluster: { case_name: "Roe v. Wade", attorneys: "Counsel for Roe" },
              opinions: [{ id: 1, type: "020lead", plain_text: "Opinion body" }],
            }),
        });
      }
      return Promise.reject(new Error(`Unexpected fetch: ${url}`));
    }) as jest.Mock;

    render(
      <Providers>
        <Home />
      </Providers>
    );

    await userEvent.type(screen.getByPlaceholderText(queryPlaceholder), "roe");
    await userEvent.click(screen.getByRole("button", { name: translations.en.search }));
    await waitFor(() => expect(screen.getByText("Roe v. Wade")).toBeInTheDocument());

    await userEvent.click(screen.getByRole("article"));
    await waitFor(() => expect(screen.getByText("Counsel for Roe")).toBeInTheDocument());
  });
});
