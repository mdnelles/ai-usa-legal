import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DetailPanel from "@/components/DetailPanel";
import type { SearchHit } from "@/lib/types";
import { translations } from "@/lib/i18n";

jest.mock("@/components/Providers", () => ({
  useLang: () => ({ t: translations.en, lang: "en" }),
}));

function makeHit(overrides: Partial<SearchHit> = {}): SearchHit {
  return {
    id: 1,
    absolute_url: "/opinion/1/test/",
    caseName: "Bilby v. Wire",
    caseNameFull: "Bilby Corporation v. Wire Industries",
    citation: ["123 U.S. 456"],
    court_id: "scotus",
    court_citation_string: "U.S.",
    dateFiled: "2009-03-01",
    docket_id: 100,
    docketNumber: "08-1234",
    judges: "Roberts, Thomas",
    precedential_status: "Published",
    snippet: "",
    status: "Published",
    suitNature: "Contract",
    citeCount: 18,
    cluster_id: 999,
    ...overrides,
  };
}

const mockClusterDetail = {
  cluster: {
    id: 999,
    case_name: "Bilby v. Wire",
    case_name_short: "Bilby",
    case_name_full: "Bilby Corporation v. Wire Industries",
    date_filed: "2009-03-01",
    court_id: "scotus",
    court_citation_string: "U.S.",
    judges: "Roberts, Thomas",
    attorneys: "John Smith for petitioner; Jane Doe for respondent",
    posture: "Certiorari to the Court of Appeals",
    disposition: "Reversed and remanded",
    procedural_history: "District court granted summary judgment",
    summary: "This case concerns contract law.",
    syllabus: "When parties contract...",
    citation_count: 18,
    precedential_status: "Published",
    nature_of_suit: "Contract",
  },
  opinions: [
    {
      id: 10,
      type: "020lead",
      per_curiam: false,
      page_count: 22,
      plain_text: "The court holds that the contract was valid. ".repeat(50),
      html_with_citations: "",
      html: "",
      extracted_by_ocr: false,
    },
    {
      id: 11,
      type: "040dissent",
      per_curiam: false,
      page_count: 8,
      plain_text: "I respectfully dissent from the majority.",
      html_with_citations: "",
      html: "",
      extracted_by_ocr: false,
    },
  ],
};

describe("DetailPanel", () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockClusterDetail),
    });
  });

  afterEach(() => jest.clearAllMocks());

  it("is not visible when hit is null", () => {
    const { container } = render(<DetailPanel hit={null} onClose={jest.fn()} />);
    const drawer = container.querySelector(".translate-x-full");
    expect(drawer).toBeInTheDocument();
  });

  it("slides in when hit is provided", () => {
    const { container } = render(<DetailPanel hit={makeHit()} onClose={jest.fn()} />);
    const drawer = container.querySelector(".translate-x-0");
    expect(drawer).toBeInTheDocument();
  });

  it("shows case name in header", () => {
    render(<DetailPanel hit={makeHit()} onClose={jest.fn()} />);
    expect(screen.getByText("Bilby v. Wire")).toBeInTheDocument();
  });

  it("shows citation in header", () => {
    render(<DetailPanel hit={makeHit()} onClose={jest.fn()} />);
    expect(screen.getByText("123 U.S. 456")).toBeInTheDocument();
  });

  it("fetches cluster detail on mount", async () => {
    render(<DetailPanel hit={makeHit()} onClose={jest.fn()} />);
    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith("/api/cluster/999", undefined)
    );
  });

  it("shows attorneys from cluster after loading", async () => {
    render(<DetailPanel hit={makeHit()} onClose={jest.fn()} />);
    await waitFor(() =>
      expect(screen.getByText("John Smith for petitioner; Jane Doe for respondent")).toBeInTheDocument()
    );
  });

  it("shows posture and disposition after loading", async () => {
    render(<DetailPanel hit={makeHit()} onClose={jest.fn()} />);
    await waitFor(() => {
      expect(screen.getByText("Certiorari to the Court of Appeals")).toBeInTheDocument();
      expect(screen.getByText("Reversed and remanded")).toBeInTheDocument();
    });
  });

  it("shows opinion tab buttons for multiple opinions", async () => {
    render(<DetailPanel hit={makeHit()} onClose={jest.fn()} />);
    await waitFor(() => {
      expect(screen.getByText("Lead Opinion")).toBeInTheDocument();
      expect(screen.getByText("Dissent")).toBeInTheDocument();
    });
  });

  it("shows text excerpt from lead opinion", async () => {
    render(<DetailPanel hit={makeHit()} onClose={jest.fn()} />);
    await waitFor(() =>
      expect(screen.getByText(/The court holds that the contract was valid/)).toBeInTheDocument()
    );
  });

  it("switches to dissent text on tab click", async () => {
    render(<DetailPanel hit={makeHit()} onClose={jest.fn()} />);
    await waitFor(() => screen.getByText("Dissent"));
    await userEvent.click(screen.getByText("Dissent"));
    expect(screen.getByText(/I respectfully dissent/)).toBeInTheDocument();
  });

  it("shows Read Full Opinion external link", async () => {
    render(<DetailPanel hit={makeHit()} onClose={jest.fn()} />);
    const link = (await screen.findByText("Read Full Opinion ↗")).closest("a");
    expect(link).toHaveAttribute("href", "https://www.courtlistener.com/opinion/1/test/");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("calls onClose when the close button is clicked", async () => {
    const onClose = jest.fn();
    render(<DetailPanel hit={makeHit()} onClose={onClose} />);
    await userEvent.click(screen.getByLabelText("Close"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls onClose when Escape key is pressed", async () => {
    const onClose = jest.fn();
    render(<DetailPanel hit={makeHit()} onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("refetches when cluster_id changes", async () => {
    const { rerender } = render(<DetailPanel hit={makeHit()} onClose={jest.fn()} />);
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));

    rerender(<DetailPanel hit={makeHit({ cluster_id: 888 })} onClose={jest.fn()} />);
    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith("/api/cluster/888", undefined)
    );
  });

  it("shows loading spinner while fetching", () => {
    global.fetch = jest.fn(() => new Promise(() => {}));
    render(<DetailPanel hit={makeHit()} onClose={jest.fn()} />);
    expect(screen.getByText("Loading case details…")).toBeInTheDocument();
  });

  it("shows Read Page button after load and starts speech synthesis", async () => {
    window.speechSynthesis = {
      cancel: jest.fn(),
      speak: jest.fn(),
    } as unknown as SpeechSynthesis;

    render(<DetailPanel hit={makeHit()} onClose={jest.fn()} />);
    await waitFor(() => expect(screen.getByText("Read Page")).toBeInTheDocument());

    await userEvent.click(screen.getByText("Read Page"));
    expect(window.speechSynthesis.speak).toHaveBeenCalled();
  });

  it("opens print window when Save as PDF is clicked", async () => {
    const mockDoc = { write: jest.fn(), close: jest.fn() };
    const mockWin = { document: mockDoc, focus: jest.fn() };
    window.open = jest.fn().mockReturnValue(mockWin);

    render(<DetailPanel hit={makeHit()} onClose={jest.fn()} />);
    await waitFor(() => expect(screen.getByText("Save as PDF")).toBeInTheDocument());

    await userEvent.click(screen.getByText("Save as PDF"));
    expect(window.open).toHaveBeenCalledWith("", "_blank");
    expect(mockDoc.write).toHaveBeenCalled();
  });
});
