"use client";

import type { ReactNode } from "react";
import { AuthProvider } from "./auth-provider";
import { DataProvider } from "./data-provider";
import { ToastProvider } from "./toast-provider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <AuthProvider>
        <DataProvider>{children}</DataProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
