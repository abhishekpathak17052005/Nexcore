"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, TRPCClientError } from "@trpc/client";
import superjson from "superjson";
import { trpc } from "@/lib/trpc";
import { getScopedOrganizationId } from "@/lib/orgScope";
import App from "@/App";
import { useState } from "react";

export default function ClientApp() {
  const [queryClient] = useState(() => {
    return new QueryClient({
      defaultOptions: {
        queries: {
          retry: (failureCount, error) => {
            if (
              error instanceof TRPCClientError &&
              (error.data?.code === "UNAUTHORIZED" ||
                error.data?.code === "FORBIDDEN")
            ) {
              return false;
            }
            return failureCount < 2;
          },
        },
      },
    });
  });
  const [trpcClient] = useState(() =>
    trpc.createClient({
      links: [
        httpBatchLink({
          url: "/api/trpc",
          transformer: superjson,
          fetch(input, init) {
            const scopedOrgId = getScopedOrganizationId();
            const headers = new Headers(init?.headers);
            if (scopedOrgId) {
              headers.set("x-nexcore-org-id", scopedOrgId);
            }
            return globalThis.fetch(input, {
              ...(init ?? {}),
              headers,
              credentials: "include",
            });
          },
        }),
      ],
    })
  );
  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </trpc.Provider>
  );
}
