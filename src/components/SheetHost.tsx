"use client";

import { useUi } from "@/store/ui";
import { ActualSheet } from "./sheets/ActualSheet";

/** 지금 열린 입력 시트를 그린다. 시트 종류는 화면을 만들면서 하나씩 붙인다. */
export function SheetHost() {
  const { sheet } = useUi();
  if (!sheet) return null;

  switch (sheet.kind) {
    case "actual":
      return <ActualSheet key={sheet.id} id={sheet.id} />;
    default:
      return null;
  }
}
