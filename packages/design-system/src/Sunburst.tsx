import type { SVGProps } from "react";

const SUNBURST_POINTS =
  "50,2 57.51,21.99 74,8.43 70.51,29.49 91.57,26 78.01,42.49 98,50 78.01,57.51 " +
  "91.57,74 70.51,70.51 74,91.57 57.51,78.01 50,98 42.49,78.01 26,91.57 29.49,70.51 " +
  "8.43,74 21.99,57.51 2,50 21.99,42.49 8.43,26 29.49,29.49 26,8.43 42.49,21.99";

export function Sunburst(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true" {...props}>
      <polygon points={SUNBURST_POINTS} />
    </svg>
  );
}
