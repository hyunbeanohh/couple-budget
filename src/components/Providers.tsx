"use client";

import type { ReactNode } from "react";
import { cloudEnabled } from "@/lib/supabase";
import { LedgerProvider } from "@/store/ledger";
import { UiProvider } from "@/store/ui";
import { AppShell } from "./AppShell";
import { CloudGate } from "./CloudGate";

/** Supabase 주소가 있으면 로그인해서 함께 쓰고, 없으면 이 브라우저에만 저장하는 시연 모드로 연다 */
export function Providers({ children }: { children: ReactNode }) {
  const app = (
    <UiProvider>
      <AppShell>{children}</AppShell>
    </UiProvider>
  );
  return cloudEnabled ? <CloudGate>{app}</CloudGate> : <LedgerProvider>{app}</LedgerProvider>;
}
