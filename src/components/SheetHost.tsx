"use client";

import { useUi } from "@/store/ui";
import { ActualSheet } from "./sheets/ActualSheet";
import { FixedSheet } from "./sheets/FixedSheet";
import { useLedger } from "@/store/ledger";
import { DaySheet } from "./sheets/DaySheet";
import { TxSheet } from "./sheets/TxSheet";

/** 지금 열린 입력 시트를 그린다. 시트 종류는 화면을 만들면서 하나씩 붙인다. */
export function SheetHost() {
  const { sheet } = useUi();
  const { allData, prefs } = useLedger();
  if (!sheet) return null;

  switch (sheet.kind) {
    case "day":
      return <DaySheet view={sheet} />;
    case "tx": {
      const item = sheet.id ? allData.tx.find(t => t.id === sheet.id && (t.vis === "shared" || t.owner === prefs.viewer)) : undefined;
      if (sheet.id && !item) return null;
      return <TxSheet key={`${prefs.viewer}-${item?.id ?? sheet.date ?? "new"}`} item={item} initial={sheet} />;
    }
    case "actual":
      return <ActualSheet key={sheet.id} id={sheet.id} />;
    case "fixed":
      return <FixedSheet key={sheet.id ?? "new"} id={sheet.id} />;
    default:
      return null;
  }
}
