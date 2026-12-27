"use client";

import Image from "next/image";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import heartPink from "./heart-pink.webp";
import heartSky from "./heart-sky.webp";
import pigHappy from "./pig-happy.webp";
import pigOpen from "./pig-open.webp";
import styles from "./opening.module.css";

export interface OpeningError {
  title: string;
  message: string;
  retry: () => void | Promise<void>;
  signOut?: () => void;
}

interface Props {
  /** 0: 가계부 찾는 중, 1: 찾았고 기록 받는 중, 2: 다 받음 */
  step: 0 | 1 | 2;
  error?: OpeningError | null;
  /** 홈이 드러나기 시작할 때 */
  onReveal?: () => void;
  /** 로딩 화면을 치워도 될 때 */
  onDone?: () => void;
}

/* 빨리 끝나도 하트가 하나씩 들어가는 모습이 보이도록, 화면이 뜬 뒤 이만큼은 지나야 넣는다 */
const PINK_MS = 600;
const SKY_MS = 1100;
/** 화면이 뜬 지 오래됐어도 두 하트 사이에는 이만큼 간격을 둔다 */
const GAP_MS = 350;
/** 마지막 하트가 들어가기 시작해서 홈이 열리기까지 */
const SETTLE_MS = 380;
const HINT_MS = 1500;
const SLOW_MS = 4000;
const REVEAL_MS = 460;
const TOAST_MS = 2200;

/* 그림 안의 자리 (px). opening.module.css의 .stage, .pig, .well과 맞춘다 */
const PIG = { left: 34, top: 80, bottom: 277 };
const SLOT = { x: 147, y: 92 };
const WELL_TOP = 300;

const place = (x: number, y: number, rotate: number, scale: number) =>
  `translate(${x - 26}px, ${y - 22}px) rotate(${rotate}deg) scale(${scale})`;
const ABOVE_SLOT = place(SLOT.x - PIG.left, WELL_TOP - 38, 0, 0.8);
const IN_SLOT = place(SLOT.x - PIG.left, WELL_TOP + 46, 0, 0.7);

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** PC 화면에는 그림이 없으므로 기다리게 하지 않는다 */
const withoutScene = () => window.matchMedia("(min-width: 1024px)").matches;

/** 이어서 보인 로딩 화면이 언제 떴고 언제 사라졌는지 */
let shown: { since: number; until: number } | null = null;

/** 로딩 화면이 뜬 시각. 서버가 그려 둔 화면이 먼저 보였으면 그때부터 센다 */
function shownSince(): number {
  const now = performance.now();
  if (!shown) return performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? now;
  return now - shown.until < 100 ? shown.since : now;
}

/**
 * 앱을 열 때 보이는 하트 저금통.
 * 떠 있기·숨쉬기·깜빡임은 CSS라서 스크립트를 받기 전에도 움직인다.
 */
export function OpeningScene({ step, error, onReveal, onDone }: Props) {
  const scene = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const pig = useRef<HTMLDivElement>(null);
  const well = useRef<HTMLDivElement>(null);
  const hearts = useRef<(HTMLDivElement | null)[]>([]);
  const dropped = useRef([false, false]);
  const since = useRef(0);
  const pinkAt = useRef(0);
  const taps = useRef(0);
  const smileTimer = useRef(0);
  const drag = useRef<{ x: number; y: number; moved: number; onPig: boolean } | null>(null);
  const spring = useRef({ tilt: 0, tiltSpeed: 0, squash: 0, squashSpeed: 0, lean: 0, frame: 0, last: 0 });

  const [saved, setSaved] = useState(0);
  const [wait, setWait] = useState<"" | "hint" | "slow">("");
  const [found, setFound] = useState(false);
  const [closing, setClosing] = useState(false);
  const [toast, setToast] = useState(false);
  const [retrying, setRetrying] = useState(false);

  // 앞 화면을 이어받으면 떠 있기와 숨쉬기도 이어서 움직여 하트가 튀지 않게 한다
  useLayoutEffect(() => {
    const continued = shown !== null;
    since.current = shownSince();
    const elapsed = performance.now() - since.current;
    if (continued && elapsed > 0) {
      scene.current?.getAnimations({ subtree: true }).forEach((a) => { a.currentTime = elapsed; });
    }
    return () => { shown = { since: since.current, until: performance.now() }; };
  }, []);

  useEffect(() => {
    const hint = window.setTimeout(() => setWait("hint"), HINT_MS);
    const slow = window.setTimeout(() => setWait("slow"), SLOW_MS);
    const motion = spring.current;
    return () => {
      window.clearTimeout(hint);
      window.clearTimeout(slow);
      window.clearTimeout(smileTimer.current);
      cancelAnimationFrame(motion.frame);
      motion.frame = 0;
    };
  }, []);

  const smile = useCallback((ms: number) => {
    stage.current?.setAttribute("data-smile", "");
    window.clearTimeout(smileTimer.current);
    smileTimer.current = window.setTimeout(() => stage.current?.removeAttribute("data-smile"), ms);
  }, []);

  /** 기울기와 눌림을 용수철처럼 움직이고, 멈추면 그만 그린다 */
  const wobble = useCallback((push = 0) => {
    const m = spring.current;
    if (reducedMotion()) return;
    m.squashSpeed -= push;
    if (m.frame) return;
    m.last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.025, Math.max(0, (now - m.last) / 1000));
      m.last = now;
      m.tiltSpeed += ((m.lean - m.tilt) * 170 - m.tiltSpeed * 7) * dt;
      m.tilt += m.tiltSpeed * dt;
      m.squashSpeed += (-m.squash * 260 - m.squashSpeed * 11) * dt;
      m.squash += m.squashSpeed * dt;
      if (pig.current) {
        pig.current.style.transform =
          `rotate(${m.tilt.toFixed(2)}deg) scale(${(1 - m.squash * 0.7).toFixed(4)}, ${(1 + m.squash).toFixed(4)})`;
      }
      const moving = Math.abs(m.lean - m.tilt) > 0.02 || Math.abs(m.tiltSpeed) > 0.05
        || Math.abs(m.squash) > 0.0005 || Math.abs(m.squashSpeed) > 0.005;
      m.frame = moving ? requestAnimationFrame(tick) : 0;
    };
    m.frame = requestAnimationFrame(tick);
  }, []);

  /** 떠 있던 하트를 저금통에 넣는다. 0: 분홍, 1: 하늘 */
  const drop = useCallback((index: 0 | 1) => {
    const heart = hearts.current[index];
    if (!heart || dropped.current[index]) return;
    dropped.current[index] = true;
    if (index === 0) pinkAt.current = performance.now();
    if (reducedMotion()) {
      heart.style.opacity = "0";
      return;
    }
    heart.animate(
      [
        { transform: getComputedStyle(heart).transform },
        { transform: ABOVE_SLOT, offset: 0.55, easing: "cubic-bezier(.6, 0, 1, .7)" },
        { transform: IN_SLOT },
      ],
      { duration: 440, easing: "ease-in-out", fill: "forwards" },
    ).onfinish = () => {
      heart.style.opacity = "0";
      smile(700);
      wobble(2.6);
    };
  }, [smile, wobble]);

  useEffect(() => {
    if (step !== 1) return;
    const delay = withoutScene() ? 0 : since.current + PINK_MS - performance.now();
    const timer = window.setTimeout(() => {
      drop(0);
      setFound(true);
    }, Math.max(0, delay));
    return () => window.clearTimeout(timer);
  }, [step, drop]);

  useEffect(() => {
    if (step !== 2) return;
    if (withoutScene()) {
      onReveal?.();
      onDone?.();
      return;
    }
    let frame = 0;
    const timers: number[] = [];
    // 투입구에서 구멍이 커지며 뒤에 준비된 홈이 드러난다
    const reveal = () => {
      onReveal?.();
      if (reducedMotion()) {
        onDone?.();
        return;
      }
      const el = scene.current;
      const box = stage.current?.getBoundingClientRect();
      if (!el || !box) {
        onDone?.();
        return;
      }
      const x = box.left + SLOT.x;
      const y = box.top + SLOT.y;
      const full = Math.hypot(Math.max(x, el.clientWidth - x), Math.max(y, el.clientHeight - y));
      const begin = performance.now();
      const open = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - begin) / REVEAL_MS));
        const radius = full * (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
        const mask = `radial-gradient(circle at ${x}px ${y}px, transparent ${radius}px, #000 ${radius + 1}px)`;
        el.style.setProperty("-webkit-mask-image", mask);
        el.style.setProperty("mask-image", mask);
        if (t < 1) {
          frame = requestAnimationFrame(open);
        } else if (taps.current) {
          setToast(true);
          timers.push(window.setTimeout(() => onDone?.(), TOAST_MS));
        } else {
          onDone?.();
        }
      };
      frame = requestAnimationFrame(open);
    };
    const now = performance.now();
    const pink = dropped.current[0] ? pinkAt.current : Math.max(now, since.current + PINK_MS);
    const sky = Math.max(now, since.current + SKY_MS, pink + GAP_MS);
    timers.push(
      window.setTimeout(() => drop(0), pink - now),
      window.setTimeout(() => {
        drop(1);
        setClosing(true);
      }, sky - now),
      window.setTimeout(reveal, sky - now + SETTLE_MS),
    );
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      cancelAnimationFrame(frame);
    };
  }, [step, drop, onReveal, onDone]);

  const playing = !closing && !error;

  /** 누른 자리에서 하트가 생겨 저금통으로 들어간다 */
  const save = (x: number, y: number) => {
    taps.current += 1;
    setSaved(taps.current);
    smile(900);
    navigator.vibrate?.(8);
    const source = hearts.current[taps.current % 2];
    if (!source || !stage.current || reducedMotion()) return;
    const heart = source.cloneNode(true) as HTMLDivElement;
    heart.className = styles.heart;
    heart.removeAttribute("style");
    stage.current.append(heart);
    const fly = heart.animate(
      [
        { transform: place(x, y, 0, 0.2) },
        { transform: place(x, y - 18, -12, 0.95), offset: 0.4 },
        { transform: place(SLOT.x, PIG.top - 38, 0, 0.8) },
      ],
      { duration: 430, easing: "ease-in-out", fill: "forwards" },
    );
    fly.onfinish = () => {
      // 투입구 앞턱에 가려지도록 돼지 안쪽 층으로 옮긴다
      well.current?.append(heart);
      fly.cancel();
      heart.animate([{ transform: ABOVE_SLOT }, { transform: IN_SLOT }], {
        duration: 200,
        easing: "cubic-bezier(.5, 0, 1, .8)",
        fill: "forwards",
      }).onfinish = () => {
        heart.remove();
        wobble(2.2);
      };
    };
  };

  const point = (e: PointerEvent) => {
    const box = stage.current?.getBoundingClientRect();
    return { x: e.clientX - (box?.left ?? 0), y: e.clientY - (box?.top ?? 0) };
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!playing || withoutScene()) return;
    const { x, y } = point(e);
    drag.current = { x, y, moved: 0, onPig: y > PIG.top && y < PIG.bottom };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = point(e).x - d.x;
    d.moved = Math.max(d.moved, Math.abs(dx));
    if (!d.onPig || d.moved <= 6) return;
    spring.current.lean = Math.max(-15, Math.min(15, dx * 0.16));
    smile(500);
    wobble();
  };
  const release = (tapped: boolean) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    spring.current.lean = 0;
    wobble();
    if (tapped && playing && d.moved <= 6) save(d.x, d.y);
  };

  const retry = async () => {
    setRetrying(true);
    try {
      await error?.retry();
    } finally {
      setRetrying(false);
    }
  };

  // key가 없으면 React가 가림막이 남은 로딩 화면 요소를 다시 써서 알림이 보이지 않는다
  if (toast) return <div key="toast" className={styles.toast} role="status">기다리는 동안 하트 {saved}개를 저금했어요</div>;

  const [kind, title, message] = error ? ["error", error.title, error.message]
    : closing ? ["done", "똔똔, 다 모였어요", ""]
    : saved ? ["saved", `하트 ${saved}개를 저금했어요`, found ? "기록을 가져오고 있어요" : "가계부를 여는 중이에요"]
    : wait === "slow" ? ["slow", "조금만 더 기다려 주세요", "연결이 느려서 시간이 걸리고 있어요"]
    : found ? ["found", "가계부를 찾았어요", "기록을 가져오고 있어요"]
    : ["open", "가계부를 여는 중이에요", wait ? "화면을 톡 누르면 하트를 저금해요" : ""];

  return (
    <div
      key="scene"
      ref={scene}
      className={styles.scene}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => release(true)}
      onPointerCancel={() => release(false)}
    >
      <div ref={stage} className={styles.stage} aria-hidden="true">
        <div className={styles.shadow} />
        <div ref={pig} className={styles.pig}>
          <div className={styles.breath}>
            <Image src={pigOpen} alt="" unoptimized priority decoding="sync" draggable={false} />
            <Image className={styles.happy} src={pigHappy} alt="" unoptimized priority decoding="sync" draggable={false} />
            <div ref={well} className={styles.well}>
              {[heartPink, heartSky].map((src, i) => (
                <div
                  key={src.src}
                  ref={(el) => { hearts.current[i] = el; }}
                  className={`${styles.heart} ${i ? styles.sky : styles.pink}`}
                >
                  <Image src={src} alt="" unoptimized priority decoding="sync" draggable={false} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div key={kind} className={`${styles.text} ${kind === "open" ? "" : styles.rise}`} role={error ? "alert" : "status"}>
        <b>{title}</b>
        <span>{message}</span>
      </div>
      {error && (
        <div className={styles.actions}>
          <button type="button" className={styles.retry} disabled={retrying} onClick={() => void retry()}>
            {retrying ? "다시 불러오는 중…" : "다시 시도"}
          </button>
          {error.signOut && <button type="button" className={styles.leave} onClick={error.signOut}>로그아웃</button>}
        </div>
      )}
    </div>
  );
}
