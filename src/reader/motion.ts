export function dismissesSheet(distance: number, velocity: number, height: number) {
  'worklet';
  return distance > height * 0.25 || (distance > 24 && velocity > 900);
}
