// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { formatTimelineDate } from "../src/public/PublicTimeline";

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  if (root) act(() => root?.unmount());
  root = null;
  container?.remove();
  container = null;
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

async function renderApp() {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 })));
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(<App />);
    await Promise.resolve();
  });
}

describe("public dialogs", () => {
  it("labels the proposal dialog, traps focus, closes with Escape and restores the trigger", async () => {
    await renderApp();
    const trigger = container?.querySelector<HTMLButtonElement>("header .text-button");
    expect(trigger).toBeTruthy();
    act(() => { trigger?.focus(); trigger?.click(); });

    const dialog = container?.querySelector<HTMLElement>('[data-dialog="proposal"]');
    expect(dialog?.getAttribute("role")).toBe("dialog");
    expect(dialog?.getAttribute("aria-labelledby")).toBe("proposal-title");
    expect(document.activeElement).toBe(dialog);
    expect(container?.querySelector("main")?.hasAttribute("inert")).toBe(true);

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true }));
    });
    expect(document.activeElement).toBe(dialog?.querySelector('button[type="submit"]'));

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(container?.querySelector('[data-dialog="proposal"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(container?.querySelector("main")?.hasAttribute("inert")).toBe(false);
  });

  it("keeps a nested contribution preview above the campaign and returns to it on Escape", async () => {
    await renderApp();
    const trigger = container?.querySelector<HTMLButtonElement>('.campaign-card button[aria-label^="View"]');
    act(() => {
      trigger?.focus();
      trigger?.click();
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(container?.querySelector('[data-dialog="campaign"]')).toBeTruthy();

    const preview = Array.from(container?.querySelectorAll<HTMLButtonElement>('[data-dialog="campaign"] button') ?? [])
      .find((button) => button.textContent?.includes("Preview a pledge"));
    act(() => preview?.click());
    const nested = container?.querySelector<HTMLElement>('[data-dialog="contribution"]');
    expect(nested?.getAttribute("aria-labelledby")).toBe("contribution-title");
    expect(document.activeElement).toBe(nested);
    expect(container?.querySelector('[data-dialog="campaign"]')?.closest(".overlay")?.hasAttribute("inert")).toBe(true);

    act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(container?.querySelector('[data-dialog="contribution"]')).toBeNull();
    expect(document.activeElement).toBe(container?.querySelector('[data-dialog="campaign"]'));
  });

  it("previews a penny pledge for the selected question without taking payment", async () => {
    await renderApp();
    const fetchCalls = vi.mocked(fetch).mock.calls.length;
    const idea = Array.from(container?.querySelectorAll<HTMLElement>(".campaign-card") ?? [])
      .find((card) => card.textContent?.includes("The American back door"));
    const trigger = idea?.querySelector<HTMLButtonElement>(".card-pledge");
    act(() => trigger?.click());

    const dialog = container?.querySelector<HTMLElement>('[data-dialog="contribution"]');
    expect(dialog?.textContent).toContain("The American back door");
    expect(dialog?.textContent).toContain("No card details");
    expect(dialog?.textContent).toContain("$0.50");
    const penny = Array.from(dialog?.querySelectorAll<HTMLButtonElement>(".amounts button") ?? [])
      .find((button) => button.textContent === "1¢");
    act(() => penny?.click());
    expect(dialog?.querySelector(".pledge-total")?.textContent).toContain("$0.01");
    const finish = Array.from(dialog?.querySelectorAll<HTMLButtonElement>("button") ?? [])
      .find((button) => button.textContent === "Finish preview");
    act(() => finish?.click());
    expect(container?.querySelector('[data-dialog="contribution"]')).toBeNull();
    expect(container?.querySelector(".toast")?.textContent).toContain("No pledge was saved and no payment was taken");
    expect(vi.mocked(fetch).mock.calls.length).toBe(fetchCalls);
  });
});

describe("timeline locale", () => {
  it("formats the same date differently for English and French", () => {
    const english = formatTimelineDate("2026-10-05", "en");
    const french = formatTimelineDate("2026-10-05", "fr");
    expect(english).toContain("Oct");
    expect(french).toContain("oct");
    expect(french).not.toBe(english);
  });
});
