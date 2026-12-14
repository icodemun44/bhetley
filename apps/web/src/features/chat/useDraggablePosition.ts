"use client";

import {
  useCallback,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";

interface Position {
  x: number;
  y: number;
}

const ORIGIN: Position = { x: 0, y: 0 };

function clampToContainer(
  next: Position,
  current: Position,
  elementRef: RefObject<HTMLElement | null>,
  containerRef: RefObject<HTMLElement | null>,
): Position {
  const element = elementRef.current;
  const container = containerRef.current;
  if (!element || !container) return next;

  const elementRect = element.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  const restLeft = elementRect.left - current.x;
  const restTop = elementRect.top - current.y;

  const minX = containerRect.left - restLeft;
  const maxX = containerRect.right - restLeft - elementRect.width;
  const minY = containerRect.top - restTop;
  const maxY = containerRect.bottom - restTop - elementRect.height;

  return {
    x: Math.min(Math.max(next.x, minX), maxX),
    y: Math.min(Math.max(next.y, minY), maxY),
  };
}

export function useDraggablePosition(
  elementRef: RefObject<HTMLElement | null>,
  containerRef: RefObject<HTMLElement | null>,
) {
  const [position, setPosition] = useState<Position>(ORIGIN);
  const [isDragging, setIsDragging] = useState(false);
  const dragOrigin = useRef<{
    pointerX: number;
    pointerY: number;
    startX: number;
    startY: number;
  } | null>(null);

  const handlePointerMove = useCallback(
    (event: PointerEvent) => {
      const origin = dragOrigin.current;
      if (!origin) return;
      const next = {
        x: origin.startX + (event.clientX - origin.pointerX),
        y: origin.startY + (event.clientY - origin.pointerY),
      };
      setPosition((current) => clampToContainer(next, current, elementRef, containerRef));
    },
    [containerRef, elementRef],
  );

  const stopDragging = useCallback(() => {
    dragOrigin.current = null;
    setIsDragging(false);
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointerup", stopDragging);
    window.removeEventListener("pointercancel", stopDragging);
  }, [handlePointerMove]);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      dragOrigin.current = {
        pointerX: event.clientX,
        pointerY: event.clientY,
        startX: position.x,
        startY: position.y,
      };
      setIsDragging(true);
      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", stopDragging);
      window.addEventListener("pointercancel", stopDragging);
    },
    [handlePointerMove, position.x, position.y, stopDragging],
  );

  return { position, isDragging, onPointerDown };
}
