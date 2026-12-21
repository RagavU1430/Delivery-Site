"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { ChevronRight, Loader2 } from "lucide-react";

interface SlideToPayButtonProps {
  label: string;
  loading?: boolean;
  disabled?: boolean;
  onConfirm: () => Promise<boolean | void> | boolean | void;
}

const THUMB_SIZE = 44;
const TRACK_PADDING = 4;
const THUMB_OFFSET = TRACK_PADDING - 1; // 3px inside the 1px border = 4px visual inset
const CONFIRM_THRESHOLD = 0.82;

export function SlideToPayButton({
  label,
  loading = false,
  disabled = false,
  onConfirm,
}: SlideToPayButtonProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [maxDrag, setMaxDrag] = useState(0);
  const startXRef = useRef(0);
  const startDragXRef = useRef(0);

  const measureMaxDrag = useCallback(() => {
    const width = trackRef.current?.clientWidth ?? 0;
    return Math.max(0, width - THUMB_SIZE - THUMB_OFFSET * 2);
  }, []);

  useEffect(() => {
    setMaxDrag(measureMaxDrag());
    const handleResize = () => setMaxDrag(measureMaxDrag());
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [measureMaxDrag]);

  useEffect(() => {
    if (!loading && !dragging) {
      setDragX(0);
    }
  }, [loading, dragging]);

  const isLocked = loading || disabled;

  const triggerConfirm = useCallback(async () => {
    const result = await onConfirm();
    if (result === false) {
      setDragX(0);
    }
  }, [onConfirm]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (isLocked) return;
    const currentMax = measureMaxDrag();
    setMaxDrag(currentMax);
    if (currentMax <= 0) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    startXRef.current = e.clientX;
    startDragXRef.current = dragX;
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging || isLocked) return;
    const delta = e.clientX - startXRef.current;
    const nextX = Math.min(Math.max(0, startDragXRef.current + delta), maxDrag);
    setDragX(nextX);
  };

  const handlePointerEnd = async (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);

    const ratio = maxDrag > 0 ? dragX / maxDrag : 0;
    if (ratio >= CONFIRM_THRESHOLD) {
      setDragX(maxDrag);
      await triggerConfirm();
    } else {
      setDragX(0);
    }
  };

  const handleKeyDown = async (e: KeyboardEvent<HTMLDivElement>) => {
    if (isLocked) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const currentMax = measureMaxDrag();
      setMaxDrag(currentMax);
      setDragX(currentMax);
      await triggerConfirm();
    }
  };

  const progressRatio = maxDrag > 0 ? Math.min(1, dragX / maxDrag) : 0;
  const fillWidth = loading
    ? "100%"
    : dragX > 0
      ? `${dragX + THUMB_OFFSET + THUMB_SIZE}px`
      : "0px";

  return (
    <div
      ref={trackRef}
      role="button"
      tabIndex={isLocked ? -1 : 0}
      aria-label={loading ? "Placing order" : label}
      aria-disabled={isLocked}
      aria-busy={loading}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onKeyDown={handleKeyDown}
      className={`relative h-[52px] w-full rounded-xl border border-border bg-accent/10 overflow-hidden select-none touch-none flex items-center justify-center focus-visible:outline-2 focus-visible:outline-accent ${
        isLocked ? "opacity-80 cursor-not-allowed" : "cursor-grab active:cursor-grabbing"
      }`}
    >
      {/* Terracotta progress fill */}
      <div
        aria-hidden="true"
        style={{ width: fillWidth }}
        className={`absolute inset-y-0 left-0 bg-accent ${
          dragging ? "" : "transition-[width] duration-300 ease-out"
        }`}
      />

      {/* Track label — padded clear of the thumb on both ends */}
      <span
        className={`relative z-10 w-full px-12 sm:px-14 text-[13px] sm:text-sm font-medium text-center whitespace-nowrap overflow-hidden text-ellipsis pointer-events-none transition-colors ${
          loading || progressRatio > 0.45 ? "text-white" : "text-foreground"
        }`}
      >
        {loading ? (
          <span className="inline-flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
            <span>Placing order...</span>
          </span>
        ) : (
          label
        )}
      </span>

      {/* Draggable thumb */}
      {!loading && (
        <div
          aria-hidden="true"
          style={{
            width: `${THUMB_SIZE}px`,
            height: `${THUMB_SIZE}px`,
            transform: `translate3d(${dragX}px, 0, 0)`,
          }}
          className={`absolute left-[3px] top-[3px] z-20 rounded-[9px] bg-accent text-white flex items-center justify-center ${
            dragging ? "" : "transition-transform duration-300 ease-out"
          }`}
        >
          <ChevronRight className="h-5 w-5" />
        </div>
      )}
    </div>
  );
}
