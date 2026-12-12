
import api from "../lib/axios";
import type { User } from "../types/auth";

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  name: string;
  email: string;
  password: string;
}

interface LoginResponse {
  message: string;
  token: string;
}

export const loginUser = async (
  credentials: LoginCredentials
): Promise<LoginResponse> => {
  const response = await api.post<LoginResponse>(
    "/auth/login",
    credentials
  );

  sessionStorage.setItem("accessToken", response.data.token);

  return response.data;
};

export const registerUser = async (
  credentials: RegisterCredentials
) => {
  const response = await api.post("/auth/register", credentials);
  return response.data;
};

export const getCurrentUser = async (): Promise<User> => {
  const response = await api.get<{
    success: boolean;
    data: User;
  }>("/auth/me");

  return response.data.data;
};

export const logoutUser = async () => {
  const response = await api.post("/auth/logout");
  return response.data;
};

export const changePassword = async (
  currentPassword: string,
  newPassword: string
) => {
  const response = await api.patch("/auth/change-password", {
    currentPassword,
    newPassword,
  });

  return response.data;
};
