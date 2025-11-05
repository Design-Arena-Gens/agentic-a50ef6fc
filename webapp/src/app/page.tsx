"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Point = { x: number; y: number };

type Selection = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type SnapTarget = {
  id: string;
  label: string;
  xFactor: number;
  yFactor: number;
};

const SNAP_TARGETS: SnapTarget[] = [
  { id: "tl", label: "1", xFactor: 0, yFactor: 0 },
  { id: "tc", label: "2", xFactor: 0.5, yFactor: 0 },
  { id: "tr", label: "3", xFactor: 1, yFactor: 0 },
  { id: "cl", label: "4", xFactor: 0, yFactor: 0.5 },
  { id: "cc", label: "5", xFactor: 0.5, yFactor: 0.5 },
  { id: "cr", label: "6", xFactor: 1, yFactor: 0.5 },
  { id: "bl", label: "7", xFactor: 0, yFactor: 1 },
  { id: "bc", label: "8", xFactor: 0.5, yFactor: 1 },
  { id: "br", label: "9", xFactor: 1, yFactor: 1 },
];

const MIN_SIZE = 12;

function normalizeSelection(anchor: Point, current: Point): Selection {
  const x = Math.min(anchor.x, current.x);
  const y = Math.min(anchor.y, current.y);
  const width = Math.abs(anchor.x - current.x);
  const height = Math.abs(anchor.y - current.y);

  return {
    x,
    y,
    width: Math.max(width, MIN_SIZE),
    height: Math.max(height, MIN_SIZE),
  };
}

function clampSelection(selection: Selection, bounds: DOMRect): Selection {
  const x = Math.min(
    Math.max(selection.x, 0),
    Math.max(bounds.width - selection.width, 0),
  );
  const y = Math.min(
    Math.max(selection.y, 0),
    Math.max(bounds.height - selection.height, 0),
  );

  return {
    ...selection,
    x,
    y,
  };
}

export default function Home() {
  const overlayRef = useRef<HTMLDivElement>(null);
  const [overlayVisible, setOverlayVisible] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [anchorPoint, setAnchorPoint] = useState<Point | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [snapMode, setSnapMode] = useState(false);

  const withOverlayCoordinates = useCallback(
    (clientPoint: Point): Point | null => {
      const bounds = overlayRef.current?.getBoundingClientRect();
      if (!bounds) {
        return null;
      }

      return {
        x: clientPoint.x - bounds.left,
        y: clientPoint.y - bounds.top,
      };
    },
    [],
  );

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      const relativePoint = withOverlayCoordinates({
        x: event.clientX,
        y: event.clientY,
      });
      if (!relativePoint) return;

      setOverlayVisible(true);
      setAnchorPoint(relativePoint);
      setSelection({
        x: relativePoint.x,
        y: relativePoint.y,
        width: 0,
        height: 0,
      });
      setSnapMode(false);
      setIsDragging(true);
    },
    [withOverlayCoordinates],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!isDragging || !anchorPoint) return;
      const currentPoint = withOverlayCoordinates({
        x: event.clientX,
        y: event.clientY,
      });
      if (!currentPoint) return;

      setSelection(normalizeSelection(anchorPoint, currentPoint));
    },
    [anchorPoint, isDragging, withOverlayCoordinates],
  );

  const finalizeSelection = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!isDragging || !anchorPoint) return;
      const currentPoint = withOverlayCoordinates({
        x: event.clientX,
        y: event.clientY,
      });
      const bounds = overlayRef.current?.getBoundingClientRect();
      if (!currentPoint || !bounds) {
        setIsDragging(false);
        return;
      }

      const normalized = normalizeSelection(anchorPoint, currentPoint);
      setSelection(clampSelection(normalized, bounds));
      setIsDragging(false);
      setSnapMode(true);
    },
    [anchorPoint, isDragging, withOverlayCoordinates],
  );

  const handlePointerUp = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      finalizeSelection(event);
    },
    [finalizeSelection],
  );

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!isDragging) return;
      finalizeSelection(event);
    },
    [finalizeSelection, isDragging],
  );

  const snapToTarget = useCallback(
    (target: SnapTarget) => {
      if (!selection) return;
      const bounds = overlayRef.current?.getBoundingClientRect();
      if (!bounds) return;

      const centerX = bounds.width * target.xFactor;
      const centerY = bounds.height * target.yFactor;
      const nextSelection: Selection = {
        ...selection,
        x: centerX - selection.width / 2,
        y: centerY - selection.height / 2,
      };

      setSelection(clampSelection(nextSelection, bounds));
      setSnapMode(false);
    },
    [selection],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelection(null);
        setSnapMode(false);
        setIsDragging(false);
        setAnchorPoint(null);
        return;
      }

      if (event.key.toLowerCase() === "enter") {
        setSelection(null);
        setSnapMode(false);
        setIsDragging(false);
        setAnchorPoint(null);
        return;
      }

      if (!snapMode || !selection) return;

      const targetIndex = parseInt(event.key, 10) - 1;
      if (Number.isNaN(targetIndex) || targetIndex < 0 || targetIndex > 8) {
        return;
      }
      const target = SNAP_TARGETS[targetIndex];
      snapToTarget(target);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selection, snapMode, snapToTarget]);

  const overlayClasses = useMemo(
    () =>
      [
        "fixed inset-0 cursor-crosshair select-none overflow-hidden bg-black/70 text-white transition-opacity duration-200",
        overlayVisible ? "opacity-100" : "pointer-events-none opacity-0",
      ].join(" "),
    [overlayVisible],
  );

  return (
    <div className="relative min-h-screen bg-black">
      <div
        ref={overlayRef}
        className={overlayClasses}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
      >
        {selection && (
          <div
            className="pointer-events-none absolute rounded-md border border-white/70 shadow-[0_0_0_9999px_rgba(0,0,0,0.6)] transition-all duration-150"
            style={{
              left: selection.x,
              top: selection.y,
              width: selection.width,
              height: selection.height,
              background: "rgba(255,255,255,0.05)",
            }}
          />
        )}

        {snapMode && selection && (
          <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
            {SNAP_TARGETS.map((target) => (
              <button
                key={target.id}
                type="button"
                className="pointer-events-auto flex items-center justify-center border border-white/10 text-lg font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
                onClick={(event) => {
                  event.stopPropagation();
                  snapToTarget(target);
                }}
              >
                {target.label}
              </button>
            ))}
          </div>
        )}

        <div className="pointer-events-none absolute bottom-6 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 text-sm text-white/70">
          <span className="rounded-full bg-white/10 px-4 py-1">
            Kliknij i przeciągnij, aby zaznaczyć obszar
          </span>
          <div className="flex gap-3">
            <span className="rounded bg-white/5 px-3 py-1">
              Enter = restart
            </span>
            <span className="rounded bg-white/5 px-3 py-1">Esc = anuluj</span>
            <span className="rounded bg-white/5 px-3 py-1">
              1–9 = punkt siatki
            </span>
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-center text-white/60">
        <div className="max-w-md px-6">
          <h1 className="text-3xl font-semibold text-white/90">
            Tryb przyciemniania ekranu
          </h1>
          <p className="mt-4 text-base leading-6">
            Wybierz dowolny fragment przeciągając mysz, a następnie umieść go w
            jednym z dziewięciu punktów siatki, klikając lub używając klawiszy
            numerycznych.
          </p>
        </div>
      </div>
    </div>
  );
}
