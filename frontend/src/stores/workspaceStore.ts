
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

import type { Workspace } from "../types/workspace";

interface WorkspaceState {
  currentWorkspace: Workspace | null;
  availableWorkspaces: Workspace[] | null;

  setCurrentWorkspace: (workspace: Workspace) => void;
  setAvailableWorkspaces: (workspaces: Workspace[]) => void;
  clearCurrentWorkspace: () => void;
  clearWorkspace: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set) => ({
      currentWorkspace: null,
      availableWorkspaces: null,

      setCurrentWorkspace: (workspace) =>
        set({ currentWorkspace: workspace }),

      setAvailableWorkspaces: (availableWorkspaces) =>
        set({ availableWorkspaces }),

      clearCurrentWorkspace: () =>
        set({ currentWorkspace: null }),

      clearWorkspace: () =>
        set({ currentWorkspace: null, availableWorkspaces: null }),
    }),
    {
      name: "bugtrace-workspace",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        currentWorkspace: state.currentWorkspace,
      }),
    }
  )
);
