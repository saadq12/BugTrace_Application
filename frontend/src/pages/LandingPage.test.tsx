import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import LandingPage from "./LandingPage";

afterEach(cleanup);

describe("LandingPage", () => {
  it("links account actions to the existing authentication routes", () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    const links = screen.getAllByRole("link");
    expect(links.some((link) => link.getAttribute("href") === "/login")).toBe(
      true,
    );
    expect(
      links.some((link) => link.getAttribute("href") === "/register"),
    ).toBe(true);
  });

  it("opens and closes the accessible mobile navigation", async () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );
    const mobileNavigation = screen.getByRole("navigation", {
      name: "Mobile navigation",
    });
    expect(
      within(mobileNavigation)
        .getByRole("link", { name: "Features" })
        .getAttribute("href"),
    ).toBe("#features");

    fireEvent.click(
      screen.getByRole("button", { name: "Close navigation menu" }),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole("navigation", { name: "Mobile navigation" }),
      ).toBeNull();
    });
  });

  it("marks the selected desktop section as current", () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    const mainNavigation = screen.getByRole("navigation", {
      name: "Main navigation",
    });
    const featuresLink = within(mainNavigation).getByRole("link", {
      name: "Features",
    });
    fireEvent.click(featuresLink);

    expect(featuresLink.getAttribute("aria-current")).toBe("location");
  });

  it("opens FAQ answers from their accessible controls", () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    const question = screen.getByRole("button", { name: "What is BugTrace?" });
    expect(question.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(question);

    expect(question.getAttribute("aria-expanded")).toBe("true");
    const answerId = question.getAttribute("aria-controls");
    expect(
      document.getElementById(answerId ?? "")?.getAttribute("aria-hidden"),
    ).toBe("false");
  });
});
