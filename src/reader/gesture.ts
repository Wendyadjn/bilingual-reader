export function startsBackSwipe(startX: number, dx: number, dy: number) {
  return startX <= 24 && dx > 12 && dx > Math.abs(dy) * 1.5;
}
export function completesBackSwipe(dx: number, dy: number, velocity: number) {
  return dx > Math.abs(dy) * 1.5 && (dx >= 90 || (dx >= 30 && velocity > 0.6));
}
