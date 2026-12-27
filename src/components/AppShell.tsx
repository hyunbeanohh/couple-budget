"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { WHO } from "@/lib/constants";
import { dayLabel, fromIso, md, toIso } from "@/lib/format";
import type { Person } from "@/lib/types";
import { useLedgerActions } from "@/store/actions";
import { useLedger } from "@/store/ledger";
import { useUi } from "@/store/ui";
import { GlassTabBar, type GlassTabItem } from "./GlassTabBar";
import { Icon, type IconName } from "./Icon";
import { InstallBanner } from "./InstallGuide";
import { SheetHost } from "./SheetHost";
import { Toast } from "./Toast";

import styles from "./account.module.css";

const NAV: GlassTabItem[] = [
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
  const { cloud, ready, prefs, period, data, theme, setPrefs, toggleTheme } = useLedger();
  const { openSheet, pickedDate, txFilter } = useUi();
  const { switchViewer } = useLedgerActions();

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const picked = pickedDate && pickedDate >= toIso(period.start) && pickedDate <= toIso(period.end) ? pickedDate : undefined;
  const openInput = (date?: string) => openSheet({
    kind: "tx",
    date,
    vis: pathname === "/transactions" && txFilter !== "all" ? txFilter : undefined,
  });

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
        <div className="logo">똔똔 가계부</div>
        <nav aria-label="주 메뉴">
          {[...NAV, { href: "/settings", label: "설정", icon: "gear" as IconName }].map((n) => (
            <Link key={n.href} href={n.href} aria-current={isActive(n.href) ? "page" : undefined} className={isActive(n.href) ? "on" : ""}>
              <Icon name={n.icon} />
              <span>{n.label}</span>
            </Link>
          ))}
        </nav>
        <button type="button" className="btn block addbtn" onClick={() => openInput()}>
          + 지출·수입 입력
        </button>
        <div className="foot">
          {cloud ? (
            <>
              {WHO[cloud.role]} 계정으로 쓰고 있어요.
              <br />
              {cloud.status === "offline" ? "연결이 끊겼어요." : cloud.pending ? "저장하고 있어요." : "모두 저장됐어요."}
            </>
          ) : (
            <>
              이 기기에만 저장돼요.
              <br />
              예시 데이터는 설정에서 초기화할 수 있어요.
            </>
          )}
        </div>
      </aside>

      <div className="main">
        <header className="top">
          <div className="period">
            <b>{period.label} 가계부</b>
            <span>
              {md(period.start)} ~ {md(period.end)}{data.startDay > 1 && ` · 매월 ${data.startDay}일 시작`}
            </span>
          </div>
          {!cloud && <div className="viewer dviewer">보는 사람 {viewerSwitch}</div>}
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

        <main>
          {cloud?.status === "offline" && (
            <div className={styles.banner} role="status">
              연결이 끊겼어요.{cloud.pending > 0 && ` 변경 ${cloud.pending}건은 연결되면 저장해요.`}
            </div>
          )}
          {!!cloud?.rejected && (
            <div className={styles.banner} role="alert">
              변경 {cloud.rejected}건을 저장하지 못해 서버 기록으로 되돌렸어요.
              <button type="button" className="btn ghost sm" onClick={cloud.dismissRejected}>확인</button>
            </div>
          )}
          {ready && pathname === "/" && <InstallBanner />}
          {ready ? children : <div className="loading">불러오는 중…</div>}
        </main>
      </div>

      <GlassTabBar items={NAV} activeHref={pathname} />
      <button type="button" className="fab" aria-label={`${picked ? `${dayLabel(fromIso(picked))} ` : ""}지출·수입 입력`} onClick={() => openInput(picked)}>
        <Icon name="plus" />
      </button>

      {cloud?.status === "syncing" && !cloud.pending && (
        <div className={styles.checking} role="status">새 기록을 확인하고 있어요</div>
      )}
      <SheetHost />
      <Toast />
    </div>
  );
}
