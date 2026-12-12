import { QueryClient } from "@tanstack/react-query";
import axios from "axios";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (failureCount, error) =>
        failureCount < 1 &&
        !(axios.isAxiosError(error) && error.response?.status === 401),
      refetchOnWindowFocus: false,
    },
  },
});
