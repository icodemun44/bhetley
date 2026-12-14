export interface BadgeShapeDrawContext {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number): void;
  closePath(): void;
}

const HEXAGON_POINTS: Array<[number, number]> = [
  [0.25, 0],
  [0.75, 0],
  [1, 0.5],
  [0.75, 1],
  [0.25, 1],
  [0, 0.5],
];

const STAR_POINTS: Array<[number, number]> = [
  [0.5, 0],
  [0.61, 0.35],
  [0.98, 0.35],
  [0.68, 0.57],
  [0.79, 0.91],
  [0.5, 0.7],
  [0.21, 0.91],
  [0.32, 0.57],
  [0.02, 0.35],
  [0.39, 0.35],
];

const SHIELD_POINTS: Array<[number, number]> = [
  [0.5, 0],
  [1, 0.2],
  [1, 0.6],
  [0.5, 1],
  [0, 0.6],
  [0, 0.2],
];

function drawPolygon(
  ctx: BadgeShapeDrawContext,
  points: Array<[number, number]>,
  width: number,
  height: number,
): void {
  const [first, ...rest] = points;
  if (!first) return;
  ctx.moveTo(first[0] * width, first[1] * height);
  for (const [x, y] of rest) {
    ctx.lineTo(x * width, y * height);
  }
  ctx.closePath();
}

export function drawBadgeShapePath(
  ctx: BadgeShapeDrawContext,
  shape: string,
  width: number,
  height: number,
): void {
  switch (shape) {
    case "CIRCLE": {
      const radius = Math.min(width, height) / 2;
      ctx.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
      break;
    }
    case "ROUNDED_SQUARE": {
      const radius = Math.min(width, height) * 0.2;
      ctx.moveTo(radius, 0);
      ctx.lineTo(width - radius, 0);
      ctx.arc(width - radius, radius, radius, -Math.PI / 2, 0);
      ctx.lineTo(width, height - radius);
      ctx.arc(width - radius, height - radius, radius, 0, Math.PI / 2);
      ctx.lineTo(radius, height);
      ctx.arc(radius, height - radius, radius, Math.PI / 2, Math.PI);
      ctx.lineTo(0, radius);
      ctx.arc(radius, radius, radius, Math.PI, (3 * Math.PI) / 2);
      ctx.closePath();
      break;
    }
    case "HEXAGON":
      drawPolygon(ctx, HEXAGON_POINTS, width, height);
      break;
    case "STAR":
      drawPolygon(ctx, STAR_POINTS, width, height);
      break;
    case "SHIELD":
      drawPolygon(ctx, SHIELD_POINTS, width, height);
      break;
    default:
      break;
  }
}
