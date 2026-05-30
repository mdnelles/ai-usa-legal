import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Providers, { useDarkMode, useLang } from "@/components/Providers";
import { translations } from "@/lib/i18n";

function TestConsumer() {
  const { dark, toggle } = useDarkMode();
  const { lang, t, toggleLang } = useLang();

  return (
    <div>
      <span data-testid="theme">{dark ? "dark" : "light"}</span>
      <span data-testid="lang">{lang}</span>
      <span data-testid="title">{t.appTitle}</span>
      <button type="button" onClick={toggle}>
        toggle-theme
      </button>
      <button type="button" onClick={toggleLang}>
        toggle-lang
      </button>
    </div>
  );
}

describe("Providers", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
  });

  it("defaults to light theme and English", async () => {
    render(
      <Providers>
        <TestConsumer />
      </Providers>
    );

    await waitFor(() => expect(screen.getByTestId("theme")).toHaveTextContent("light"));
    expect(screen.getByTestId("lang")).toHaveTextContent("en");
    expect(screen.getByTestId("title")).toHaveTextContent(translations.en.appTitle);
  });

  it("restores theme and language from localStorage", async () => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem("lang", "es");

    render(
      <Providers>
        <TestConsumer />
      </Providers>
    );

    await waitFor(() => {
      expect(screen.getByTestId("theme")).toHaveTextContent("dark");
      expect(screen.getByTestId("lang")).toHaveTextContent("es");
      expect(screen.getByTestId("title")).toHaveTextContent(translations.es.appTitle);
      expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    });
  });

  it("toggles dark mode and persists to localStorage", async () => {
    render(
      <Providers>
        <TestConsumer />
      </Providers>
    );

    await waitFor(() => expect(screen.getByTestId("theme")).toHaveTextContent("light"));
    await userEvent.click(screen.getByRole("button", { name: "toggle-theme" }));

    await waitFor(() => {
      expect(screen.getByTestId("theme")).toHaveTextContent("dark");
      expect(localStorage.getItem("theme")).toBe("dark");
      expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    });
  });

  it("toggles language and persists to localStorage", async () => {
    render(
      <Providers>
        <TestConsumer />
      </Providers>
    );

    await waitFor(() => expect(screen.getByTestId("lang")).toHaveTextContent("en"));
    await userEvent.click(screen.getByRole("button", { name: "toggle-lang" }));

    await waitFor(() => {
      expect(screen.getByTestId("lang")).toHaveTextContent("es");
      expect(localStorage.getItem("lang")).toBe("es");
      expect(screen.getByTestId("title")).toHaveTextContent(translations.es.appTitle);
    });
  });
});
