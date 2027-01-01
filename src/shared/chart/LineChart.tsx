import * as React from "react";
import type { Point } from "@/shared/chart/geometry";
import {
  areaPath,
  formatCompact,
  niceTicks,
  scaleLinear,
  smoothLinePath,
} from "@/shared/chart/geometry";

export interface LineSeries {
  name: string;
  data: Point[];
  color?: string;
  dashed?: boolean;
}

export function LineChart({
  series,
  height = 180,
  formatValue = formatCompact,
  showGrid = true,
}: {
  series: LineSeries[];
  height?: number;
  formatValue?: (value: number) => string;
  showGrid?: boolean;
}) {
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const gradId = React.useId();
  const [width, setWidth] = React.useState(640);
  const [hover, setHover] = React.useState<number | null>(null);

  React.useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const labels = series[0]?.data.map((p) => p.label) ?? [];
  const allValues = series.flatMap((s) => s.data.map((p) => p.value));
  const max = allValues.length ? Math.max(...allValues) : 1;
  const ticks = niceTicks(0, max, 4);
  const top = ticks[ticks.length - 1] || 1;

  const padL = 42;
  const padR = 10;
  const padT = 10;
  const padB = 22;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const x = scaleLinear([0, Math.max(1, labels.length - 1)], [padL, padL + plotW]);
  const y = scaleLinear([0, top], [padT + plotH, padT]);

  const colorFor = (i: number, provided?: string) =>
    provided ?? `var(--color-chart-${Math.min(i + 1, 4)})`;

  return (
    <div ref={wrapRef} className="relative w-full">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label="Grafik garis"
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colorFor(0, series[0]?.color)} stopOpacity={0.22} />
            <stop offset="100%" stopColor={colorFor(0, series[0]?.color)} stopOpacity={0.01} />
          </linearGradient>
        </defs>

        {showGrid
          ? ticks.map((t) => (
              <g key={t}>
                <line
                  x1={padL}
                  x2={width - padR}
                  y1={y(t)}
                  y2={y(t)}
                  stroke="var(--chart-grid)"
                  strokeWidth={1}
                  strokeDasharray="3 4"
                />
                <text
                  x={padL - 6}
                  y={y(t) + 3}
                  textAnchor="end"
                  fontSize={11}
                  fill="var(--chart-axis)"
                >
                  {formatValue(t)}
                </text>
              </g>
            ))
          : null}

        {series.map((s, si) => {
          const color = colorFor(si, s.color);
          const base = smoothLinePath(
            s.data,
            (i) => x(i),
            (v) => y(v),
          );
          return (
            <g key={s.name}>
              {si === 0 && s.data.length > 0 ? (
                <path
                  d={areaPath(base, s.data, (i) => x(i), padT + plotH)}
                  fill={`url(#${gradId})`}
                />
              ) : null}
              <path
                d={base}
                fill="none"
                stroke="var(--fg)"
                strokeWidth={si === 0 ? 5 : 4.6}
                strokeDasharray={s.dashed ? "6 5" : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={base}
                fill="none"
                stroke={color}
                strokeWidth={si === 0 ? 2.6 : 2.2}
                strokeDasharray={s.dashed ? "6 5" : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {!s.dashed && s.data.length <= 14
                ? s.data.map((p, i) => (
                    <circle
                      key={`${s.name}-dot-${i}`}
                      cx={x(i)}
                      cy={y(p.value)}
                      r={si === 0 ? 3.5 : 3}
                      fill={color}
                      stroke="var(--fg)"
                      strokeWidth={1.5}
                    />
                  ))
                : null}
            </g>
          );
        })}

        {labels.map((label, i) => (
          <g key={`${label}-${i}`}>
            <line
              x1={x(i)}
              x2={x(i)}
              y1={padT}
              y2={padT + plotH}
              stroke="transparent"
              strokeWidth={Math.max(8, plotW / Math.max(1, labels.length))}
              onMouseEnter={() => setHover(i)}
            />
            {i % Math.ceil(Math.max(1, labels.length / 7)) === 0 ? (
              <text
                x={x(i)}
                y={height - 6}
                textAnchor="middle"
                fontSize={9}
                fill="var(--chart-axis)"
              >
                {label}
              </text>
            ) : null}
          </g>
        ))}

        {hover !== null ? (
          <line
            x1={x(hover)}
            x2={x(hover)}
            y1={padT}
            y2={padT + plotH}
            stroke="var(--chart-grid)"
            strokeWidth={1}
            strokeDasharray="2 3"
          />
        ) : null}

        {hover !== null
          ? series.map((s, si) => (
              <g key={`dot-${s.name}`}>
                <circle
                  cx={x(hover)}
                  cy={y(s.data[hover]?.value ?? 0)}
                  r={6}
                  fill={colorFor(si, s.color)}
                  fillOpacity={0.18}
                />
                <circle
                  cx={x(hover)}
                  cy={y(s.data[hover]?.value ?? 0)}
                  r={2.6}
                  fill={colorFor(si, s.color)}
                />
              </g>
            ))
          : null}
      </svg>

      {hover !== null && labels.length > 0 ? (
        <div
          className="pointer-events-none absolute top-1 -translate-x-1/2 whitespace-nowrap rounded-[10px] bg-inkPrimary px-2.5 py-1 text-[11px] font-bold tabular-nums text-white shadow-popover dark:bg-limeAccent dark:text-inkPrimary"
          style={{
            left: Math.min(Math.max(x(hover), 64), Math.max(width - 64, 64)),
          }}
        >
          {labels[hover]} · {formatValue(series[0]?.data[hover]?.value ?? 0)}
        </div>
      ) : null}
      {labels.length > 0 ? (
        <details className="mt-3 text-xs text-inkSecondary dark:text-darkSecondary">
          <summary className="w-fit cursor-pointer font-medium hover:text-inkPrimary dark:hover:text-darkInk">
            Lihat data grafik
          </summary>
          <div className="mt-2 max-h-64 overflow-auto rounded-[12px] border border-hairline dark:border-darkHairline">
            <table className="w-full text-left tabular-nums">
              <caption className="sr-only">Data grafik berdasarkan periode</caption>
              <thead>
                <tr>
                  <th scope="col" className="px-3 py-2">
                    Periode
                  </th>
                  {series.map((s) => (
                    <th scope="col" key={s.name} className="px-3 py-2">
                      {s.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {labels.map((label, i) => (
                  <tr key={`${label}-${i}`}>
                    <th scope="row" className="px-3 py-2 font-medium">
                      {label}
                    </th>
                    {series.map((s) => (
                      <td key={s.name} className="px-3 py-2">
                        {s.data[i] ? formatValue(s.data[i].value) : "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </div>
  );
}
