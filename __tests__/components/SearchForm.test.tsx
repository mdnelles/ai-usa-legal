import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SearchForm from "@/components/SearchForm";
import type { Court } from "@/lib/types";
import { translations } from "@/lib/i18n";

jest.mock("@/components/Providers", () => ({
  useLang: () => ({ t: translations.en, lang: "en" }),
}));

const mockCourts: Court[] = [
  {
    id: "scotus",
    full_name: "Supreme Court of the United States",
    short_name: "Supreme Court",
    citation_string: "U.S.",
    jurisdiction: "F",
    has_opinion_scraper: true,
    has_oral_argument_scraper: true,
    in_use: true,
    position: 1,
    date_modified: "2020-01-01",
  },
  {
    id: "ca9",
    full_name: "Court of Appeals for the Ninth Circuit",
    short_name: "Ninth Circuit",
    citation_string: "9th Cir.",
    jurisdiction: "F",
    has_opinion_scraper: true,
    has_oral_argument_scraper: true,
    in_use: true,
    position: 2,
    date_modified: "2020-01-01",
  },
  {
    id: "cal",
    full_name: "California Supreme Court",
    short_name: "Cal. Supreme",
    citation_string: "Cal.",
    jurisdiction: "S",
    has_opinion_scraper: true,
    has_oral_argument_scraper: false,
    in_use: true,
    position: 3,
    date_modified: "2020-01-01",
  },
];

const queryPlaceholder = 'e.g. "first amendment" AND school';

describe("SearchForm", () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockCourts),
    });
  });

  afterEach(() => jest.clearAllMocks());

  it("loads courts on mount", async () => {
    render(
      <SearchForm searchType="o" onSearch={jest.fn()} onSearchTypeChange={jest.fn()} />
    );
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith("/api/courts"));
  });

  it("submits basic query params", async () => {
    const onSearch = jest.fn();
    render(
      <SearchForm searchType="o" onSearch={onSearch} onSearchTypeChange={jest.fn()} />
    );

    await userEvent.type(screen.getByPlaceholderText(queryPlaceholder), "wire fraud");
    await userEvent.click(screen.getByRole("button", { name: translations.en.search }));

    expect(onSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "o",
        q: "wire fraud",
        order_by: "score desc",
        stat_Published: true,
        stat_Unpublished: true,
      })
    );
  });

  it("calls onSearchTypeChange when oral arguments tab is clicked", async () => {
    const onSearchTypeChange = jest.fn();
    render(
      <SearchForm searchType="o" onSearch={jest.fn()} onSearchTypeChange={onSearchTypeChange} />
    );

    await userEvent.click(screen.getByRole("button", { name: translations.en.oralArguments }));
    expect(onSearchTypeChange).toHaveBeenCalledWith("oa");
  });

  it("submits advanced fields when expanded", async () => {
    const onSearch = jest.fn();
    render(
      <SearchForm searchType="o" onSearch={onSearch} onSearchTypeChange={jest.fn()} />
    );

    await userEvent.click(screen.getByRole("button", { name: /Advanced Search Options/i }));
    await userEvent.type(screen.getByPlaceholderText(translations.en.caseNamePlaceholder), "Roe v. Wade");
    await userEvent.type(screen.getByPlaceholderText(translations.en.judgePlaceholder), "Blackmun");
    await userEvent.click(screen.getByRole("button", { name: translations.en.search }));

    expect(onSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        case_name: "Roe v. Wade",
        judge: "Blackmun",
      })
    );
  });

  it("selects courts and includes them in submit", async () => {
    const onSearch = jest.fn();
    render(
      <SearchForm searchType="o" onSearch={onSearch} onSearchTypeChange={jest.fn()} />
    );

    await userEvent.click(screen.getByRole("button", { name: /Advanced Search Options/i }));
    await waitFor(() => expect(screen.getByText("Supreme Court of the United States")).toBeInTheDocument());

    await userEvent.click(screen.getByRole("checkbox", { name: /Supreme Court of the United States/i }));
    await userEvent.click(screen.getByRole("button", { name: translations.en.search }));

    expect(onSearch).toHaveBeenCalledWith(
      expect.objectContaining({ court: "scotus" })
    );
  });

  it("filters courts by search text", async () => {
    render(
      <SearchForm searchType="o" onSearch={jest.fn()} onSearchTypeChange={jest.fn()} />
    );

    await userEvent.click(screen.getByRole("button", { name: /Advanced Search Options/i }));
    await waitFor(() => expect(screen.getByText("Supreme Court of the United States")).toBeInTheDocument());

    await userEvent.type(screen.getByPlaceholderText(translations.en.searchCourts), "ninth");
    expect(screen.getByText("Court of Appeals for the Ninth Circuit")).toBeInTheDocument();
    expect(screen.queryByText("Supreme Court of the United States")).not.toBeInTheDocument();
  });

  it("shows argued date fields for oral arguments type", async () => {
    render(
      <SearchForm searchType="oa" onSearch={jest.fn()} onSearchTypeChange={jest.fn()} />
    );

    await userEvent.click(screen.getByRole("button", { name: /Advanced Search Options/i }));
    expect(screen.getByText(translations.en.arguedAfter)).toBeInTheDocument();
    expect(screen.queryByText(translations.en.filedAfter)).not.toBeInTheDocument();
  });

  it("syncs fields from initialParams", async () => {
    render(
      <SearchForm
        searchType="o"
        onSearch={jest.fn()}
        onSearchTypeChange={jest.fn()}
        initialParams={{ q: "first amendment", court: "scotus ca9" }}
      />
    );

    expect(screen.getByDisplayValue("first amendment")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Advanced Search Options/i }));
    await waitFor(() => expect(screen.getByText("Supreme Court of the United States")).toBeInTheDocument());
    expect(screen.getByText("(2 selected)")).toBeInTheDocument();
  });
});
