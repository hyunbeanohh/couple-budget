"use client";

import type { ReactNode } from "react";
import { LedgerProvider } from "@/store/ledger";
import { UiProvider } from "@/store/ui";
import { AppShell } from "./AppShell";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <LedgerProvider>
      <UiProvider>
        <AppShell>{children}</AppShell>
      </UiProvider>
    </LedgerProvider>
  );
}
