// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppOffer } from "./app-offer";

const serverAnswers = (status: number) =>
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ status }));

const offer = (missingApp: boolean) =>
  render(<AppOffer code="ABCD2345" missingApp={missingApp} onUseBrowser={() => {}} />);

const link = (name: string) => screen.getByRole("link", { name });

afterEach(() => vi.unstubAllGlobals());

describe("AppOffer", () => {
  it("puts opening the app first", () => {
    serverAnswers(200);
    offer(false);
    expect(link("Abrir la app")).toHaveClass("bg-plate");
    expect(link("Abrir la app").getAttribute("href")).toContain("intent://rastreador/ABCD2345#");
    expect(link("Descargar la app")).not.toHaveClass("bg-plate");
    expect(link("Descargar la app")).toHaveAttribute("href", "/api/v1/app");
  });

  it("puts downloading first when the app is not installed", () => {
    serverAnswers(200);
    offer(true);
    expect(link("Descargar la app")).toHaveClass("bg-plate");
    expect(link("Abrir la app")).not.toHaveClass("bg-plate");
    expect(screen.getByRole("status")).toHaveTextContent("no está instalada");
  });

  it("only offers to open it when there is nothing to download", async () => {
    serverAnswers(404);
    offer(false);
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "Descargar la app" })).toBeNull(),
    );
    expect(link("Abrir la app")).toHaveClass("bg-plate");
    expect(fetch).toHaveBeenCalledWith("/api/v1/app", { method: "HEAD" });
  });
});
