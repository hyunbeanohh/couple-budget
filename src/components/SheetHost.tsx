"use client";

import { useUi } from "@/store/ui";
import { ActualSheet } from "./sheets/ActualSheet";
import { FixedSheet } from "./sheets/FixedSheet";
import { TxSheet } from "./sheets/TxSheet";

/** 지금 열린 입력 시트를 그린다. 시트 종류는 화면을 만들면서 하나씩 붙인다. */
export function SheetHost() {
  const { sheet } = useUi();
  if (!sheet) return null;

  switch (sheet.kind) {
    case "tx":
      return <TxSheet />;
    case "actual":
      return <ActualSheet key={sheet.id} id={sheet.id} />;
    case "fixed":
      return <FixedSheet key={sheet.id ?? "new"} id={sheet.id} />;
    default:
      return null;
  }
}
