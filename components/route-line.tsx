import { routeShape } from "@/lib/polyline";
import { cn } from "@/lib/utils";

/**
 * Identity motif: the shape of the run, with no map behind it. The app has no
 * login, so street names and landmarks stay out on purpose.
 */
export function RouteLine({
  polyline,
  width,
  height,
  stroke = 2,
  ends = false,
  className,
}: {
  polyline: string | null;
  width: number;
  height: number;
  stroke?: number;
  ends?: boolean;
  className?: string;
}) {
  const shape = routeShape(polyline);
  if (!shape) return null;

  const pad = stroke * 2.5;
  const scale = Math.min((width - pad * 2) / (shape.width || 1e-6), (height - pad * 2) / (shape.height || 1e-6));
  const ox = (width - shape.width * scale) / 2;
  const oy = (height - shape.height * scale) / 2;
  const xy = shape.points.map(([x, y]) => [ox + x * scale, oy + y * scale]);
  const [start, end] = [xy[0], xy[xy.length - 1]];

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={cn("block", className)} aria-hidden>
      <polyline
        points={xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {ends ? (
        <>
          <circle cx={end[0]} cy={end[1]} r={stroke * 2} fill="currentColor" />
          <circle cx={start[0]} cy={start[1]} r={stroke * 2} fill="var(--background)" stroke="currentColor" strokeWidth={stroke} />
        </>
      ) : null}
    </svg>
  );
}
