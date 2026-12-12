import axios from "axios";
import { create } from "zustand";

import type { User } from "../types/auth";
import {
  getCurrentUser,
  logoutUser,
} from "../services/authService";
import { getMyWorkspaces } from "../services/workspaceService";
import { useWorkspaceStore } from "./workspaceStore";

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  initializationError: string | null;

  setUser: (user: User) => void;
  clearSession: () => void;
  logout: () => Promise<void>;
  initialize: () => Promise<void>;
}

let initializationRequest: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isInitializing: true,
  initializationError: null,

  setUser: (user) =>
    set({
      user,
      isAuthenticated: true,
      isInitializing: false,
      initializationError: null,
    }),

  clearSession: () => {
    sessionStorage.removeItem("accessToken");
    useWorkspaceStore.getState().clearWorkspace();
    set({
      user: null,
      isAuthenticated: false,
      isInitializing: false,
      initializationError: null,
    });
  },

  logout: async () => {
    try {
      await logoutUser();
    } catch {
      // Local logout must still complete if the API is unavailable.
    } finally {
      get().clearSession();
    }
  },

  initialize: () => {
    if (initializationRequest) {
      return initializationRequest;
    }

    initializationRequest = (async () => {
      const token = sessionStorage.getItem("accessToken");

      if (!token) {
        useWorkspaceStore.getState().clearWorkspace();
        set({
          user: null,
          isAuthenticated: false,
          isInitializing: false,
          initializationError: null,
        });
        return;
      }

      set({
        isInitializing: true,
        initializationError: null,
      });

      try {
        const user = await getCurrentUser();
        set({ user, isAuthenticated: true });

        const response = await getMyWorkspaces();
        const activeWorkspaces = response.data.filter(
          (workspace) => workspace.status === "active",
        );
        const workspaceStore = useWorkspaceStore.getState();
        const persistedWorkspace = workspaceStore.currentWorkspace;
        const validatedWorkspace = activeWorkspaces.find(
          (workspace) => workspace._id === persistedWorkspace?._id,
        );

        workspaceStore.setAvailableWorkspaces(activeWorkspaces);

        if (validatedWorkspace) {
          workspaceStore.setCurrentWorkspace(validatedWorkspace);
        } else {
          workspaceStore.clearCurrentWorkspace();
        }
      } catch (error) {
        const status = axios.isAxiosError(error)
          ? error.response?.status
          : undefined;

        if (status === 401 || status === 403) {
          get().clearSession();
          return;
        }

        set({
          initializationError:
            "Unable to verify your session and workspace. Check your connection and retry.",
        });
      } finally {
        set({ isInitializing: false });
      }
    })().finally(() => {
      initializationRequest = null;
    });

    return initializationRequest;
  },
}));
