"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useLayoutEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { Icon, type IconName } from "./Icon";
import s from "./glassTabBar.module.css";

export type GlassTabItem = { href: string; label: string; icon: IconName };

type Props = {
  items: GlassTabItem[];
  /** 지금 선택된 탭의 href */
  activeHref: string;
  /** 지정하면 페이지 이동 대신 이 함수를 부른다(미리보기용) */
  onSelect?: (href: string) => void;
};

/* 움직임 값. 탭할 때는 살짝 지나쳤다 돌아오는 스프링, 끌 때는 손가락을 거의 바로 따라가는 스프링 */
const TAP_SPRING = { k: 380, c: 26 };
const DRAG_SPRING = { k: 1400, c: 75 };
const LIFT_SPRING = { k: 520, c: 30 };
const LONG_PRESS_MS = 280;
const MOVE_SLOP = 10;
const CANCEL_LIFT_PX = 40;
const MAGNIFY = 0.32;

type Mode = "idle" | "press" | "drag";

/**
 * 리퀴드 글래스 하단 탭.
 * 선택 표시(렌즈)는 탭 바를 확대한 복사본을 보여주는 창이라 필터 없이 모든 브라우저에서 같게 보인다.
 * 일반 탭: 렌즈가 스프링으로 이동하며 속도만큼 늘어난다.
 * 꾹 누르기(또는 옆으로 끌기): 렌즈가 떠올라 아이콘을 확대하고, 손을 떼면 가장 가까운 탭에 붙는다.
 */
export function GlassTabBar({ items, activeHref, onSelect }: Props) {
  const router = useRouter();
  const navRef = useRef<HTMLElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  const matchIndex = items.findIndex((n) =>
    n.href === "/" ? activeHref === "/" : activeHref.startsWith(n.href),
  );
  // 설정처럼 하단 탭에 없는 화면에서는 선택 표시를 숨긴다
  const none = matchIndex < 0;
  const activeIndex = Math.max(0, matchIndex);

  // 매 프레임 바뀌는 값은 리렌더 없이 ref에 둔다
  const st = useRef({
    x: 0,
    v: 0,
    target: 0,
    lift: 0,
    liftV: 0,
    liftTarget: 0,
    spring: TAP_SPRING,
    ready: false,
    raf: 0,
    last: 0,
    reduce: false,
    mode: "idle" as Mode,
    pointerId: -1,
    startX: 0,
    startY: 0,
    fingerX: 0,
    fingerV: 0,
    fingerT: 0,
    timer: 0 as number | ReturnType<typeof setTimeout>,
    origin: 0,
    hover: -1,
    suppressClick: false,
    selected: 0,
    none: false,
  });

  const center = useCallback((i: number) => {
    const t = tabRefs.current[i];
    return t ? t.offsetLeft + t.offsetWidth / 2 : 0;
  }, []);

  const nearest = useCallback(
    (x: number) => {
      let best = 0;
      for (let i = 1; i < items.length; i++) {
        if (Math.abs(center(i) - x) < Math.abs(center(best) - x)) best = i;
      }
      return best;
    },
    [items.length, center],
  );

  const paint = useCallback(() => {
    const nav = navRef.current;
    const lens = lensRef.current;
    const copy = copyRef.current;
    const first = tabRefs.current[0];
    if (!nav || !lens || !copy || !first) return;
    const S = st.current;
    const W = nav.clientWidth;
    const H = nav.clientHeight;
    const tw = first.offsetWidth;
    const th = first.offsetHeight;
    const L = S.lift;
    const speed = S.reduce ? 0 : Math.abs(S.v);

    // 떠오르면 커지고, 빠르게 움직이면 가로로 길고 얇아진다
    const w = tw + L * (S.reduce ? 0 : 14) + Math.min(tw * 1.1, speed / 8);
    const h = th + L * (S.reduce ? 0 : 16) - Math.min(8, speed / 90);
    const pad = first.offsetLeft;
    const x = Math.max(pad + w / 2 - L * 8, Math.min(W - pad - w / 2 + L * 8, S.x));
    const y = first.offsetTop + th / 2;
    const lx = x - w / 2;
    const ly = y - h / 2;
    const M = 1 + (S.reduce ? 0 : MAGNIFY) * L;

    lens.style.width = `${w}px`;
    lens.style.height = `${h}px`;
    lens.style.borderRadius = `${Math.min(w, h) / 2}px`;
    lens.style.transform = `translate3d(${lx}px, ${ly}px, 0)`;
    lens.style.setProperty("--lift", L.toFixed(3));
    const hide = S.none && L < 0.02;
    lens.style.opacity = hide ? "0" : "";
    copy.style.width = `${W}px`;
    copy.style.height = `${H}px`;
    // 렌즈 중심 아래 점은 그대로 두고 주변만 M배로 키운다
    copy.style.transform = `translate3d(${-lx + x - M * x}px, ${-ly + y - M * y}px, 0) scale(${M})`;

    // 렌즈 아래에 있는 원래 탭은 숨겨 아이콘이 겹쳐 보이지 않게 한다
    tabRefs.current.forEach((t, i) => {
      if (!t) return;
      const d = Math.abs(center(i) - x);
      const o = hide ? 1 : Math.max(0, Math.min(1, (d - w * 0.3) / (tw * 0.5)));
      t.style.setProperty("--under", (1 - o).toFixed(3));
    });
  }, [center]);

  /** 한 프레임 계산. 계속 움직여야 하면 true */
  const step = useCallback(
    (now: number): boolean => {
      const S = st.current;
      const dt = Math.min(0.034, (now - S.last) / 1000 || 0.016);
      S.last = now;
      if (S.reduce) {
        S.x = S.target;
        S.v = 0;
        S.lift = S.liftTarget;
        S.liftV = 0;
      } else {
        // 안정적으로 계산하려고 1/240초씩 나눠 적분한다
        const steps = Math.max(1, Math.ceil(dt * 240));
        const h = dt / steps;
        for (let i = 0; i < steps; i++) {
          const a = -S.spring.k * (S.x - S.target) - S.spring.c * S.v;
          S.v += a * h;
          S.x += S.v * h;
          const la = -LIFT_SPRING.k * (S.lift - S.liftTarget) - LIFT_SPRING.c * S.liftV;
          S.liftV += la * h;
          S.lift += S.liftV * h;
        }
      }
      paint();
      const settled =
        S.mode !== "drag" &&
        Math.abs(S.x - S.target) < 0.2 &&
        Math.abs(S.v) < 4 &&
        Math.abs(S.lift - S.liftTarget) < 0.002 &&
        Math.abs(S.liftV) < 0.02;
      if (settled) {
        S.x = S.target;
        S.v = 0;
        S.lift = S.liftTarget;
        S.liftV = 0;
        paint();
        return false;
      }
      return true;
    },
    [paint],
  );

  // 멈춰 있을 때는 프레임 갱신을 하지 않고, 움질 때만 다시 돌린다
  const kick = useCallback(() => {
    const S = st.current;
    if (S.raf) return;
    S.last = performance.now();
    const loop = (now: number) => {
      S.raf = step(now) ? requestAnimationFrame(loop) : 0;
    };
    S.raf = requestAnimationFrame(loop);
  }, [step]);

  const moveTo = useCallback(
    (i: number) => {
      const S = st.current;
      S.selected = i;
      S.spring = TAP_SPRING;
      S.target = center(i);
      kick();
    },
    [center, kick],
  );

  // 처음 그릴 때와 크기가 바뀔 때는 움직이지 않고 바로 제자리에 둔다
  useLayoutEffect(() => {
    const S = st.current;
    const nav = navRef.current;
    if (!nav) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    S.reduce = mq.matches;
    const onMq = () => {
      S.reduce = mq.matches;
    };
    mq.addEventListener("change", onMq);
    const snap = () => {
      S.x = S.target = center(S.selected);
      S.v = 0;
      paint();
    };
    const ro = new ResizeObserver(snap);
    ro.observe(nav);
    return () => {
      mq.removeEventListener("change", onMq);
      ro.disconnect();
      cancelAnimationFrame(S.raf);
      S.raf = 0;
      clearTimeout(S.timer);
    };
  }, [center, paint]);

  useLayoutEffect(() => {
    const S = st.current;
    const wasNone = S.none;
    S.none = none;
    if (!S.ready || (wasNone && !none)) {
      // 처음 그릴 때와 선택 표시가 숨어 있다가 나타날 때는 제자리에 바로 둔다
      S.ready = true;
      S.selected = activeIndex;
      S.x = S.target = center(activeIndex);
      S.v = 0;
      paint();
      return;
    }
    if (none) {
      paint();
      return;
    }
    if (S.mode !== "drag" && S.selected !== activeIndex) moveTo(activeIndex);
  }, [activeIndex, none, center, paint, moveTo]);

  const go = (i: number) => {
    const href = items[i].href;
    if (onSelect) onSelect(href);
    else router.push(href);
  };

  const localX = (clientX: number) => {
    const nav = navRef.current!;
    return clientX - nav.getBoundingClientRect().left - nav.clientLeft;
  };

  const setPressed = (i: number) => {
    navRef.current?.style.setProperty("--press-i", String(i));
    navRef.current?.setAttribute("data-pressing", i >= 0 ? "true" : "false");
    tabRefs.current.forEach((t, j) => t?.toggleAttribute("data-pressed", j === i));
    copyRef.current
      ?.querySelectorAll<HTMLElement>("[data-copy-tab]")
      .forEach((t, j) => t.toggleAttribute("data-pressed", j === i));
  };

  const beginDrag = () => {
    const S = st.current;
    const nav = navRef.current;
    if (!nav || S.mode !== "press") return;
    S.mode = "drag";
    clearTimeout(S.timer);
    setPressed(-1);
    try {
      nav.setPointerCapture(S.pointerId);
    } catch {
      /* 이미 손을 뗀 경우 */
    }
    nav.setAttribute("data-lifted", "true");
    S.origin = S.selected;
    S.hover = S.selected;
    S.spring = DRAG_SPRING;
    S.target = S.fingerX;
    S.liftTarget = 1;
    kick();
  };

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    const S = st.current;
    S.mode = "press";
    S.pointerId = e.pointerId;
    S.startX = e.clientX;
    S.startY = e.clientY;
    S.fingerX = localX(e.clientX);
    S.fingerT = performance.now();
    S.fingerV = 0;
    setPressed(nearest(S.fingerX));
    clearTimeout(S.timer);
    S.timer = setTimeout(beginDrag, LONG_PRESS_MS);
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const S = st.current;
    if (e.pointerId !== S.pointerId || S.mode === "idle") return;
    const now = performance.now();
    const x = localX(e.clientX);
    const dt = Math.max(1, now - S.fingerT) / 1000;
    S.fingerV = S.fingerV * 0.6 + ((x - S.fingerX) / dt) * 0.4;
    S.fingerX = x;
    S.fingerT = now;

    if (S.mode === "press") {
      const dx = Math.abs(e.clientX - S.startX);
      const dy = Math.abs(e.clientY - S.startY);
      if (dx > MOVE_SLOP && dx > dy) beginDrag();
      else if (dy > MOVE_SLOP * 2) {
        clearTimeout(S.timer);
        S.mode = "idle";
        setPressed(-1);
      }
      return;
    }

    // 끌기: 탭 바 끝을 넘어가면 고무줄처럼 저항을 준다
    const lo = center(0);
    const hi = center(items.length - 1);
    let t = x;
    if (x < lo) t = lo - (lo - x) * 0.25;
    if (x > hi) t = hi + (x - hi) * 0.25;
    S.target = t;
    const lifted = e.clientY < navRef.current!.getBoundingClientRect().top - CANCEL_LIFT_PX;
    navRef.current?.toggleAttribute("data-cancel", lifted);

    // 탭 경계를 지날 때 짧은 진동(Android만. iOS Safari는 지원하지 않는다)
    const i = nearest(t);
    if (i !== S.hover) {
      S.hover = i;
      if ("vibrate" in navigator && !S.reduce) navigator.vibrate?.(6);
    }
    kick();
  };

  const endPointer = (e: PointerEvent<HTMLElement>, cancelled: boolean) => {
    const S = st.current;
    if (e.pointerId !== S.pointerId) return;
    clearTimeout(S.timer);
    setPressed(-1);
    const nav = navRef.current;
    if (S.mode === "drag") {
      const outside = nav ? e.clientY < nav.getBoundingClientRect().top - CANCEL_LIFT_PX : false;
      // 렌즈가 아직 따라오는 중이어도 손가락이 놓인 탭을 고른다
      const i = cancelled || outside ? S.origin : nearest(S.target);
      S.spring = TAP_SPRING;
      // 손을 뗀 속도를 이어받아 목표 탭으로 붙는다
      S.v = S.reduce ? 0 : Math.max(-2500, Math.min(2500, S.fingerV));
      S.target = center(i);
      S.selected = i;
      S.liftTarget = 0;
      S.suppressClick = true;
      setTimeout(() => {
        S.suppressClick = false;
      }, 400);
      nav?.removeAttribute("data-lifted");
      nav?.removeAttribute("data-cancel");
      kick();
      if (!(cancelled || outside) && (i !== S.origin || S.none)) go(i);
    }
    S.mode = "idle";
    S.pointerId = -1;
  };

  const onClick = (e: MouseEvent<HTMLAnchorElement>, i: number) => {
    const S = st.current;
    if (S.suppressClick) {
      e.preventDefault();
      return;
    }
    // 화면 전환을 기다리지 않고 렌즈부터 움직인다
    moveTo(i);
    if (onSelect) {
      e.preventDefault();
      onSelect(items[i].href);
    }
  };

  return (
    <nav
      ref={navRef}
      className={s.bar}
      aria-label="하단 메뉴"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => endPointer(e, false)}
      onPointerCancel={(e) => endPointer(e, true)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {items.map((n, i) => (
        <Link
          key={n.href}
          ref={(el) => {
            tabRefs.current[i] = el;
          }}
          href={n.href}
          className={s.tab}
          aria-current={i === matchIndex ? "page" : undefined}
          draggable={false}
          onClick={(e) => onClick(e, i)}
        >
          <Icon name={n.icon} />
          <span>{n.label}</span>
        </Link>
      ))}

      {/* 렌즈: 확대한 탭 복사본을 보여주는 창. 화면 낭독기에는 숨긴다 */}
      <div ref={lensRef} className={s.lens} aria-hidden="true">
        <div ref={copyRef} className={s.copy}>
          {items.map((n) => (
            <div key={n.href} className={s.copyTab} data-copy-tab="">
              <Icon name={n.icon} />
              <span>{n.label}</span>
            </div>
          ))}
        </div>
      </div>
    </nav>
  );
}
