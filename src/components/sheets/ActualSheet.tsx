"use client";

import { useState } from "react";
import { useLedgerActions } from "@/store/actions";
import { useLedger } from "@/store/ledger";
import { useUi } from "@/store/ui";
import { MoneyInput, Sheet, SheetButtons } from "../ui";

/** 관리비·통신비처럼 금액이 바뀌는 고정지출을 체크할 때 실제 금액 입력 */
export function ActualSheet({ id }: { id: string }) {
  const { data, prefs } = useLedger();
  const { closeSheet, showToast } = useUi();
  const { payFixedWithActual } = useLedgerActions();
  const item = data.fixed.find((f) => f.id === id);
  const [amount, setAmount] = useState(item?.amount ?? 0);

  if (!item) return null;

  const save = () => {
    if (!amount) {
      showToast("금액을 입력해 주세요");
      return;
    }
    closeSheet();
    payFixedWithActual(item.id, amount, prefs.viewer);
  };

  return (
    <Sheet title={`${item.name} 실제 금액`} onClose={closeSheet}>
      <div className="sub" style={{ marginBottom: 14 }}>
        금액이 매달 바뀌는 항목이에요. 이번 달 실제로 낸 금액을 입력하세요.
      </div>
      <div className="field">
        <MoneyInput large autoFocus value={amount} onChange={setAmount} />
      </div>
      <SheetButtons onCancel={closeSheet} onSave={save} saveLabel="납부 체크" />
    </Sheet>
  );
}
