import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import BugBadge from "./components/bugs/BugBadge";
import ConfirmDialog from "./components/ui/ConfirmDialog";
import ThemeToggle from "./components/layout/ThemeToggle";
import { ThemeProvider } from "./components/layout/ThemeProvider";

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.classList.remove("dark");
});

afterEach(() => cleanup());

describe("P4 shared visual controls", () => {
  it("switches and persists the selected theme", () => {
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Switch to dark theme" }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem("bugtrace-theme")).toBe("dark");
    expect(screen.getByRole("button", { name: "Switch to light theme" }).getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Switch to light theme" }));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(window.localStorage.getItem("bugtrace-theme")).toBe("light");
  });

  it("keeps status meaning in readable text as well as color", () => {
    render(<BugBadge kind="status" value="in_progress" />);
    expect(screen.getByText("In Progress")).toBeTruthy();
  });

  it("renders a labelled confirmation dialog and traps focus until cancellation", () => {
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        open
        title="Archive this project?"
        description="Project history will be preserved."
        confirmLabel="Archive project"
        onCancel={onCancel}
        onConfirm={vi.fn()}
      />,
    );

    const dialog = screen.getByRole("alertdialog", { name: "Archive this project?" });
    expect(screen.getByText("Project history will be preserved.")).toBeTruthy();
    const cancelButton = screen.getByRole("button", { name: "Cancel" });
    const confirmButton = screen.getByRole("button", { name: "Archive project" });
    expect(document.activeElement).toBe(cancelButton);
    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(confirmButton);
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(document.activeElement).toBe(cancelButton);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledOnce();
  });
});
