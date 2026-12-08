import { useFrame } from '@react-three/fiber';
export default function PerformanceSampler({ telemetry }) {
  // Runs after the normal-priority simulation/presentation callbacks. This samples
  // the Canvas render loop, not an unrelated browser animation loop.
  useFrame(() => telemetry.frame(performance.now()));
  return null;
}
