"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { WHO } from "@/lib/constants";
import { md } from "@/lib/format";
import type { Person } from "@/lib/types";
import { useLedgerActions } from "@/store/actions";
import { useLedger } from "@/store/ledger";
import { useUi } from "@/store/ui";
import { Icon, type IconName } from "./Icon";
import { SheetHost } from "./SheetHost";
import { Toast } from "./Toast";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "홈", icon: "home" },
  { href: "/fixed", label: "고정지출", icon: "fixed" },
  { href: "/transactions", label: "내역", icon: "list" },
  { href: "/stats", label: "통계", icon: "stats" },
  { href: "/assets", label: "자산", icon: "asset" },
];

const VIEWERS: Person[] = ["me", "wife"];

/** 사이드바(웹), 상단 바, 하단 탭(모바일), 빠른 입력 버튼 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { ready, prefs, period, data, theme, setPrefs, toggleTheme } = useLedger();
  const { openSheet } = useUi();
  const { switchViewer } = useLedgerActions();

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const openInput = () => openSheet({ kind: "tx" });

  const viewerSwitch = (
    <div className="seg">
      {VIEWERS.map((v) => (
        <button
          key={v}
          type="button"
          className={prefs.viewer === v ? "on" : ""}
          aria-pressed={prefs.viewer === v}
          onClick={() => switchViewer(v)}
        >
          {WHO[v]}
        </button>
      ))}
    </div>
  );

  return (
    <div className="app">
      <aside className="side">
        <div className="logo">또부가</div>
        <nav aria-label="주 메뉴">
          {[...NAV, { href: "/settings", label: "설정", icon: "gear" as IconName }].map((n) => (
            <Link key={n.href} href={n.href} className={isActive(n.href) ? "on" : ""}>
              <Icon name={n.icon} />
              <span>{n.label}</span>
            </Link>
          ))}
        </nav>
        <button type="button" className="btn block addbtn" onClick={openInput}>
          + 지출·수입 입력
        </button>
        <div className="foot">
          이 기기에만 저장돼요.
          <br />
          예시 데이터는 설정에서 초기화할 수 있어요.
        </div>
      </aside>

      <div className="main">
        <header className="top">
          <div className="period">
            <span className="mbrand">또부가</span>
            <b>{period.label} 가계부</b>
            <span>
              {md(period.start)} ~ {md(period.end)} · 급여일 {data.startDay}일 기준
            </span>
          </div>
          <div className="viewer dviewer">보는 사람 {viewerSwitch}</div>
          <button
            type="button"
            className="iconbtn"
            title="금액 가리기"
            aria-label="금액 가리기"
            aria-pressed={prefs.hide}
            onClick={() => setPrefs({ hide: !prefs.hide })}
          >
            <Icon name={prefs.hide ? "eyeoff" : "eye"} />
          </button>
          <button
            type="button"
            className="iconbtn"
            title="다크 모드"
            aria-label="다크 모드"
            onClick={toggleTheme}
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} />
          </button>
          <Link className="iconbtn" href="/settings" title="설정" aria-label="설정">
            <Icon name="gear" />
          </Link>
        </header>

        <div className="mtop-viewer">
          <span className="sub">시연용: 누구 화면으로 볼지</span>
          {viewerSwitch}
        </div>

        <main>{ready ? children : <div className="loading">불러오는 중…</div>}</main>
      </div>

      <nav className="tabs" aria-label="하단 메뉴">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={isActive(n.href) ? "on" : ""}>
            <Icon name={n.icon} />
            <span>{n.label}</span>
          </Link>
        ))}
      </nav>
      <button type="button" className="fab" aria-label="지출·수입 입력" onClick={openInput}>
        <Icon name="plus" />
      </button>

      <SheetHost />
      <Toast />
    </div>
  );
}
