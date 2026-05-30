import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ResultCard from "@/components/ResultCard";
import type { SearchHit } from "@/lib/types";

// Mock the Providers hook
jest.mock("@/components/Providers", () => ({
  useLang: () => ({
    t: {
      argued: "Argued",
      filed: "Filed",
      citations: "citations",
      judges: "Judge",
      judgesPlural: "Judges",
    },
    lang: "en",
  }),
}));

function makeHit(overrides: Partial<SearchHit> = {}): SearchHit {
  return {
    id: 1,
    absolute_url: "/opinion/1/test/",
    caseName: "Test v. State",
    caseNameFull: "Test Corp v. State of California",
    citation: ["123 U.S. 456", "2020 WL 12345"],
    court_id: "scotus",
    court_citation_string: "U.S.",
    dateFiled: "2020-06-01",
    docket_id: 100,
    docketNumber: "20-100",
    judges: "Roberts, Thomas",
    precedential_status: "Published",
    snippet: "",
    status: "Published",
    suitNature: "Civil Rights",
    citeCount: 42,
    cluster_id: 999,
    ...overrides,
  };
}

describe("ResultCard", () => {
  it("renders the case name", () => {
    render(<ResultCard hit={makeHit()} type="o" onClick={jest.fn()} />);
    expect(screen.getByText("Test v. State")).toBeInTheDocument();
  });

  it("falls back to caseNameFull when caseName is empty", () => {
    render(<ResultCard hit={makeHit({ caseName: "" })} type="o" onClick={jest.fn()} />);
    expect(screen.getByText("Test Corp v. State of California")).toBeInTheDocument();
  });

  it("falls back to docket number when both names are empty", () => {
    render(<ResultCard hit={makeHit({ caseName: "", caseNameFull: "" })} type="o" onClick={jest.fn()} />);
    expect(screen.getByText(/Docket No\. 20-100/)).toBeInTheDocument();
  });

  it("shows citations", () => {
    render(<ResultCard hit={makeHit()} type="o" onClick={jest.fn()} />);
    expect(screen.getByText(/123 U\.S\. 456/)).toBeInTheDocument();
  });

  it("shows court citation string", () => {
    render(<ResultCard hit={makeHit()} type="o" onClick={jest.fn()} />);
    expect(screen.getByText("U.S.")).toBeInTheDocument();
  });

  it("shows cite count", () => {
    render(<ResultCard hit={makeHit()} type="o" onClick={jest.fn()} />);
    expect(screen.getByText(/42/)).toBeInTheDocument();
  });

  it("shows judges", () => {
    render(<ResultCard hit={makeHit()} type="o" onClick={jest.fn()} />);
    expect(screen.getByText(/Roberts, Thomas/)).toBeInTheDocument();
  });

  it("shows plural judge label for multiple judges", () => {
    render(<ResultCard hit={makeHit()} type="o" onClick={jest.fn()} />);
    expect(screen.getByText("Judges:")).toBeInTheDocument();
  });

  it("shows singular judge label for one judge", () => {
    render(<ResultCard hit={makeHit({ judges: "Roberts" })} type="o" onClick={jest.fn()} />);
    expect(screen.getByText("Judge:")).toBeInTheDocument();
  });

  it("shows snippet when present", () => {
    render(<ResultCard hit={makeHit({ snippet: "The court held that…" })} type="o" onClick={jest.fn()} />);
    expect(screen.getByText("The court held that…")).toBeInTheDocument();
  });

  it("shows precedential status badge for opinions", () => {
    render(<ResultCard hit={makeHit()} type="o" onClick={jest.fn()} />);
    expect(screen.getByText("Published")).toBeInTheDocument();
  });

  it("shows mic icon for oral arguments instead of status badge", () => {
    render(<ResultCard hit={makeHit()} type="oa" onClick={jest.fn()} />);
    expect(screen.getByTitle("Oral Argument Audio")).toBeInTheDocument();
    expect(screen.queryByText("Published")).not.toBeInTheDocument();
  });

  it("calls onClick when clicked", async () => {
    const onClick = jest.fn();
    render(<ResultCard hit={makeHit()} type="o" onClick={onClick} />);
    await userEvent.click(screen.getByRole("article"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("applies selected styles when selected=true", () => {
    const { container } = render(<ResultCard hit={makeHit()} type="o" onClick={jest.fn()} selected={true} />);
    expect(container.firstChild).toHaveClass("border-blue-500");
  });

  it("does not apply selected styles when selected=false", () => {
    const { container } = render(<ResultCard hit={makeHit()} type="o" onClick={jest.fn()} selected={false} />);
    expect(container.firstChild).not.toHaveClass("border-blue-500");
  });

  it("shows duration for oral argument type", () => {
    render(<ResultCard hit={makeHit({ duration: 3725 })} type="oa" onClick={jest.fn()} />);
    expect(screen.getByText("⏱ 62:05")).toBeInTheDocument();
  });

  it("falls back to citation when names and docket are empty", () => {
    render(
      <ResultCard
        hit={makeHit({ caseName: "", caseNameFull: "", docketNumber: "", docket_number: "" })}
        type="o"
        onClick={jest.fn()}
      />
    );
    expect(screen.getByText("123 U.S. 456")).toBeInTheDocument();
  });

  it('shows "Untitled Opinion" when no title metadata exists', () => {
    render(
      <ResultCard
        hit={makeHit({
          caseName: "",
          caseNameFull: "",
          docketNumber: "",
          docket_number: "",
          citation: [],
        })}
        type="o"
        onClick={jest.fn()}
      />
    );
    expect(screen.getByText("Untitled Opinion")).toBeInTheDocument();
  });
});
