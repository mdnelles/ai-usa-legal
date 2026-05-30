import { translations } from "@/lib/i18n";

describe("translations", () => {
  const enKeys = Object.keys(translations.en);
  const esKeys = Object.keys(translations.es);

  it("en and es have the same keys", () => {
    expect(enKeys.sort()).toEqual(esKeys.sort());
  });

  it("no empty strings in en", () => {
    for (const [key, value] of Object.entries(translations.en)) {
      if (value.trim() === "") throw new Error(`en.${key} is empty`);
    }
  });

  it("no empty strings in es", () => {
    for (const [key, value] of Object.entries(translations.es)) {
      if (value.trim() === "") throw new Error(`es.${key} is empty`);
    }
  });

  it("en and es appTitle are different (actually translated)", () => {
    expect(translations.en.appTitle).not.toBe(translations.es.appTitle);
  });

  it("language toggles are cross-referenced (en shows ES, es shows EN)", () => {
    expect(translations.en.language).toBe("ES");
    expect(translations.es.language).toBe("EN");
  });
});
