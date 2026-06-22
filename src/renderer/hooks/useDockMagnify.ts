import { useRef, useState } from 'react';

/** macOS-dock-style hover magnification: icons near the cursor grow, falling off smoothly with
 *  vertical distance, computed from each icon's own measured position rather than its index — so
 *  it stays correct regardless of icon size/gap. Returns per-index scale values plus the mouse
 *  handlers and refs the caller wires onto its container/icon elements. */
export function useDockMagnify(enabled: boolean, intensityPercent: number, count: number) {
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [scales, setScales] = useState<number[]>([]);

  const maxExtra = intensityPercent / 100; // extra scale (on top of 1) directly under the cursor
  const spreadPx = 36; // falloff radius — how far the magnification effect reaches to neighbors

  function handleMouseMove(event: React.MouseEvent): void {
    if (!enabled) return;
    const mouseY = event.clientY;
    setScales(
      itemRefs.current.slice(0, count).map((el) => {
        if (!el) return 1;
        const rect = el.getBoundingClientRect();
        const distance = mouseY - (rect.top + rect.height / 2);
        return 1 + maxExtra * Math.exp(-(distance * distance) / (2 * spreadPx * spreadPx));
      }),
    );
  }

  function handleMouseLeave(): void {
    setScales([]);
  }

  function setItemRef(index: number) {
    return (el: HTMLDivElement | null) => {
      itemRefs.current[index] = el;
    };
  }

  function scaleFor(index: number): number {
    return scales[index] ?? 1;
  }

  return { setItemRef, scaleFor, handleMouseMove, handleMouseLeave };
}
