import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import BugLoader from "./BugLoader";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("BugLoader", () => {
  it("announces inline loading with its label", () => {
    render(<BugLoader variant="inline" label="Loading projects..." />);

    expect(
      screen.getByRole("status", { name: "Loading projects..." }),
    ).toBeTruthy();
  });

  it("keeps the fullscreen status hidden for fast requests", () => {
    vi.useFakeTimers();
    render(
      <BugLoader
        variant="fullscreen"
        label="Checking your session..."
        delayMs={120}
      />,
    );

    expect(screen.queryByRole("status")).toBeNull();
    act(() => vi.advanceTimersByTime(120));
    expect(
      screen.getByRole("status", { name: "Checking your session..." }),
    ).toBeTruthy();
  });

  it("keeps button loading decorative and dimension-stable", () => {
    const { container } = render(
      <button type="button" aria-busy="true">
        <BugLoader variant="button" />
        Saving
      </button>,
    );

    expect(screen.getByRole("button", { name: "Saving" })).toBeTruthy();
    expect(container.querySelector('[aria-hidden="true"]')).toBeTruthy();
    expect(container.querySelector("svg")).toBeTruthy();
  });
});
