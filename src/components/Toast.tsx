"use client";

import { useUi } from "@/store/ui";

/** 화면 아래 5초 알림 + 실행취소 */
export function Toast() {
  const { toast, hideToast } = useUi();
  if (!toast) return null;

  return (
    <div className="toast" role="status" key={toast.id}>
      <span>{toast.message}</span>
      {toast.undo && (
        <button
          type="button"
          onClick={() => {
            toast.undo?.();
            hideToast();
          }}
        >
          실행취소
        </button>
      )}
    </div>
  );
}
