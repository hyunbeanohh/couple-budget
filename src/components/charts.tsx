"use client";

import { useEffect, useRef, useState } from "react";
import { savingRate } from "@/lib/calc";
import { man } from "@/lib/format";
import type { Category, MonthSummary } from "@/lib/types";

/** 부모 너비를 따라가는 차트용 너비 측정 */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** 월별 수입·지출 막대 + 저축률 선 */
export function MonthlyBarChart({
  data,
  selected,
  onSelect,
}: {
  data: MonthSummary[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const H = 220;
  const padBottom = 26;
  const padTop = 22;

  const max = Math.max(1, ...data.map((m) => Math.max(m.inc, m.exp))) * 1.1;
  const groupW = width / Math.max(data.length, 1);
  const barW = Math.min(22, groupW * 0.28);
  const y = (v: number) => padTop + (H - padBottom - padTop) * (1 - v / max);
  const rateY = (r: number) => padTop + (H - padBottom - padTop) * (1 - r / 0.6);
  const done = data.filter((m) => !m.current);
  const points = done.map((m, i) => [groupW * i + groupW / 2, rateY(savingRate(m))] as const);

  return (
    <div className="chartbox" ref={ref}>
      {width > 0 && (
        <svg width={width} height={H} style={{ display: "block", overflow: "visible" }} role="img" aria-label="월별 수입과 지출">
          <line x1={0} x2={width} y1={H - padBottom} y2={H - padBottom} stroke="var(--line)" />
          {data.map((m, i) => {
            const cx = groupW * i + groupW / 2;
            const on = i === selected;
            const opacity = on ? 1 : 0.45;
            return (
              <g key={m.label} style={{ cursor: "pointer" }} onClick={() => onSelect(i)}>
                <rect x={groupW * i} y={0} width={groupW} height={H} fill="transparent" />
                <rect
                  x={cx - barW - 2}
                  y={y(m.inc)}
                  width={barW}
                  height={H - padBottom - y(m.inc)}
                  rx={4}
                  fill="var(--chart-inc)"
                  opacity={opacity}
                />
                <rect
                  x={cx + 2}
                  y={y(m.exp)}
                  width={barW}
                  height={H - padBottom - y(m.exp)}
                  rx={4}
                  fill="var(--chart-exp)"
                  opacity={opacity}
                  fillOpacity={m.current ? 0.45 : 1}
                  stroke={m.current ? "var(--chart-exp)" : undefined}
                  strokeDasharray={m.current ? "3 2" : undefined}
                />
                <text
                  x={cx}
                  y={H - 8}
                  textAnchor="middle"
                  fontSize={12}
                  fill={on ? "var(--fg)" : "var(--sub)"}
                  fontWeight={on ? 700 : 400}
                >
                  {m.label}
                </text>
              </g>
            );
          })}
          <polyline
            points={points.map((p) => p.join(",")).join(" ")}
            fill="none"
            stroke="var(--chart-line)"
            strokeWidth={1.6}
            style={{ pointerEvents: "none" }}
          />
          {points.map(([px, py], i) => (
            <g key={done[i].label} style={{ pointerEvents: "none" }}>
              <circle cx={px} cy={py} r={3.2} fill="var(--card)" stroke="var(--chart-line)" strokeWidth={1.6} />
              <text x={px} y={py - 8} textAnchor="middle" fontSize={10.5} fill="var(--sub)">
                {Math.round(savingRate(done[i]) * 100)}%
              </text>
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}

/** 분류별 지출 도넛 */
export function CategoryDonut({
  items,
  hide,
}: {
  items: { category: Category; amount: number }[];
  hide: boolean;
}) {
  const total = items.reduce((s, x) => s + x.amount, 0);
  const r = 58;
  const C = 2 * Math.PI * r;
  const segments = items.reduce<{ category: Category; len: number; offset: number }[]>((acc, x) => {
    const offset = acc.length ? acc[acc.length - 1].offset + acc[acc.length - 1].len : 0;
    acc.push({ category: x.category, len: total ? (x.amount / total) * C : 0, offset });
    return acc;
  }, []);

  return (
    <svg viewBox="0 0 150 150" width={150} height={150} role="img" aria-label="분류별 지출 비율">
      <circle cx={75} cy={75} r={r} fill="none" stroke="var(--fill)" strokeWidth={16} />
      {segments.map((s) => (
        <circle
          key={s.category.id}
          cx={75}
          cy={75}
          r={r}
          fill="none"
          stroke={s.category.color}
          strokeWidth={16}
          strokeDasharray={`${Math.max(s.len - 2, 0)} ${C}`}
          strokeDashoffset={-s.offset}
          transform="rotate(-90 75 75)"
        />
      ))}
      <text x={75} y={71} textAnchor="middle" fontSize={11} fill="var(--sub)">
        합계
      </text>
      <text x={75} y={90} textAnchor="middle" fontSize={15} fontWeight={700} fill="var(--fg)">
        {man(total, hide)}원
      </text>
    </svg>
  );
}

/** 순자산 추이 선 그래프 */
export function NetWorthLine({ data: months, hide }: { data: MonthSummary[]; hide: boolean }) {
  const data = months.flatMap(({ label, nw }) => (nw === undefined ? [] : [{ label, nw }]));
  const [ref, width] = useWidth<HTMLDivElement>();
  const H = 90;
  const values = data.map((m) => m.nw);
  const min = Math.min(...values) * 0.995;
  const max = Math.max(...values) * 1.002;
  const range = max - min || 1;
  // 기록이 한 달뿐이면 가운데에 둬서 글자가 잘리지 않게 한다
  const single = values.length === 1;
  const x = (i: number) => (single ? width / 2 : 14 + ((width - 28) * i) / (values.length - 1));
  const y = (n: number) => 8 + (H - 30) * (1 - (n - min) / range);
  const last = values.length - 1;

  return (
    <div ref={ref} style={{ height: H, marginTop: 12 }}>
      {width > 0 && values.length > 0 && (
        <svg width={width} height={H} role="img" aria-label="순자산 추이">
          <polyline
            points={values.map((n, i) => `${x(i)},${y(n)}`).join(" ")}
            fill="none"
            stroke="var(--brand)"
            strokeWidth={2.2}
            strokeLinejoin="round"
          />
          {values.map((n, i) => (
            <g key={data[i].label}>
              <circle cx={x(i)} cy={y(n)} r={i === last ? 4 : 2.5} fill="var(--brand)" />
              <text x={x(i)} y={H - 4} textAnchor="middle" fontSize={11} fill="var(--sub)">
                {data[i].label}
              </text>
            </g>
          ))}
          <text
            x={x(last)}
            y={y(values[last]) - 9}
            textAnchor={single ? "middle" : "end"}
            fontSize={11}
            fontWeight={700}
            fill="var(--fg)"
          >
            {hide ? "•••" : `${(values[last] / 1e8).toFixed(2)}억`}
          </text>
        </svg>
      )}
    </div>
  );
}
