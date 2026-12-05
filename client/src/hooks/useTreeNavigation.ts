import { useState, useRef, useEffect, useCallback } from 'react';
import type React from 'react';

export const MIN_TREE_ZOOM = 0.3;
export const MAX_TREE_ZOOM = 2.0;
export const BUTTON_ZOOM_STEP = 0.2;
const DRAG_THRESHOLD_PX = 6;

export interface TreeTransform {
  zoom: number;
  panX: number;
  panY: number;
}

export interface TreeViewportState extends TreeTransform {
  isAnimating: boolean;
}

/** Clamps zoom factor strictly within [30%, 200%]. */
export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(MAX_TREE_ZOOM, Math.max(MIN_TREE_ZOOM, zoom));
}

/**
 * Computes new transform so the tree coordinate beneath (focalX, focalY)
 * remains anchored at the same screen position after zooming.
 */
export function computeZoomAroundPoint(
  current: TreeTransform,
  targetZoom: number,
  focalX: number,
  focalY: number
): TreeTransform {
  const nextZoom = clampZoom(targetZoom);
  if (Math.abs(nextZoom - current.zoom) < 0.0001) {
    return current;
  }

  const scaleRatio = nextZoom / current.zoom;
  return {
    zoom: nextZoom,
    panX: focalX - (focalX - current.panX) * scaleRatio,
    panY: focalY - (focalY - current.panY) * scaleRatio,
  };
}

/**
 * Computes optimal zoom (30% - 100%) and centered pan offsets so the full
 * visible tree fits comfortably inside the viewport with breathing space.
 */
export function computeFitToScreenTransform(
  viewportWidth: number,
  viewportHeight: number,
  contentWidth: number,
  contentHeight: number,
  padding = 16
): TreeTransform {
  if (viewportWidth <= 0 || viewportHeight <= 0 || contentWidth <= 0 || contentHeight <= 0) {
    return { zoom: 1, panX: 0, panY: 0 };
  }

  const availW = Math.max(viewportWidth - padding * 2, 80);
  const availH = Math.max(viewportHeight - padding * 2, 80);
  const rawScale = Math.min(availW / contentWidth, availH / contentHeight);
  const zoom = clampZoom(Math.min(rawScale, 1));

  const scaledW = contentWidth * zoom;
  const scaledH = contentHeight * zoom;

  return {
    zoom,
    panX: (viewportWidth - scaledW) / 2,
    panY: scaledH <= viewportHeight ? (viewportHeight - scaledH) / 2 : padding,
  };
}

/**
 * Restores zoom to 100% and centers the tree within the viewport.
 */
export function computeResetViewTransform(
  viewportWidth: number,
  viewportHeight: number,
  contentWidth: number,
  contentHeight: number
): TreeTransform {
  const zoom = 1;
  if (viewportWidth <= 0 || viewportHeight <= 0 || contentWidth <= 0 || contentHeight <= 0) {
    return { zoom, panX: 0, panY: 0 };
  }

  return {
    zoom,
    panX: (viewportWidth - contentWidth) / 2,
    panY: contentHeight <= viewportHeight ? (viewportHeight - contentHeight) / 2 : 24,
  };
}

function getTouchDistance(t1: React.Touch | Touch, t2: React.Touch | Touch): number {
  return Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
}

function isInteractiveControl(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest('button, input, select, textarea, a'));
}

/**
 * Interactive zoom, drag-pan, touch-pinch, fit-to-screen, and reset-view hook
 * for the VIVTRON MLM Team Tree canvas.
 */
export function useTreeNavigation() {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  const [viewport, setViewport] = useState<TreeViewportState>({
    zoom: 1,
    panX: 0,
    panY: 0,
    isAnimating: false,
  });
  const [isDragging, setIsDragging] = useState(false);

  // Synced ref prevents stale closures inside high-frequency wheel/mouse/touch handlers
  const transformRef = useRef<TreeTransform>({ zoom: 1, panX: 0, panY: 0 });
  const isFitModeRef = useRef<boolean>(true);
  const suppressClickRef = useRef<boolean>(false);
  const clearClickTimerRef = useRef<number | null>(null);

  const dragStateRef = useRef<{
    active: boolean;
    startClientX: number;
    startClientY: number;
    startPanX: number;
    startPanY: number;
    hasDragged: boolean;
  }>({
    active: false,
    startClientX: 0,
    startClientY: 0,
    startPanX: 0,
    startPanY: 0,
    hasDragged: false,
  });

  const pinchStateRef = useRef<{
    active: boolean;
    lastDist: number;
    lastMidX: number;
    lastMidY: number;
  }>({
    active: false,
    lastDist: 0,
    lastMidX: 0,
    lastMidY: 0,
  });

  const applyTransform = useCallback((next: TreeTransform, animate: boolean) => {
    transformRef.current = next;
    setViewport({ ...next, isAnimating: animate });
  }, []);

  const scheduleClickUnsuppress = useCallback(() => {
    if (clearClickTimerRef.current !== null) {
      window.clearTimeout(clearClickTimerRef.current);
    }
    clearClickTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
      clearClickTimerRef.current = null;
    }, 120);
  }, []);

  const fitToScreen = useCallback((animate = true) => {
    const vp = viewportRef.current;
    const content = contentRef.current;
    if (!vp || !content) return;

    isFitModeRef.current = true;
    const padding = vp.clientWidth < 640 ? 12 : 20;
    const next = computeFitToScreenTransform(
      vp.clientWidth,
      vp.clientHeight,
      content.offsetWidth,
      content.offsetHeight,
      padding
    );
    applyTransform(next, animate);
  }, [applyTransform]);

  const resetView = useCallback((animate = true) => {
    const vp = viewportRef.current;
    const content = contentRef.current;
    if (!vp || !content) return;

    isFitModeRef.current = false;
    const next = computeResetViewTransform(
      vp.clientWidth,
      vp.clientHeight,
      content.offsetWidth,
      content.offsetHeight
    );
    applyTransform(next, animate);
  }, [applyTransform]);

  const zoomAroundViewportCenter = useCallback((nextZoom: number) => {
    const vp = viewportRef.current;
    const focalX = vp ? vp.clientWidth / 2 : 0;
    const focalY = vp ? vp.clientHeight / 2 : 0;

    isFitModeRef.current = false;
    const next = computeZoomAroundPoint(transformRef.current, nextZoom, focalX, focalY);
    applyTransform(next, true);
  }, [applyTransform]);

  const zoomIn = useCallback(() => {
    const current = transformRef.current.zoom;
    const target = Math.round((current + BUTTON_ZOOM_STEP) * 100) / 100;
    zoomAroundViewportCenter(target);
  }, [zoomAroundViewportCenter]);

  const zoomOut = useCallback(() => {
    const current = transformRef.current.zoom;
    const target = Math.round((current - BUTTON_ZOOM_STEP) * 100) / 100;
    zoomAroundViewportCenter(target);
  }, [zoomAroundViewportCenter]);

  // Attach non-passive wheel listener for smooth cursor-anchored zooming without outer page scroll
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const rect = vp.getBoundingClientRect();
      const focalX = e.clientX - rect.left;
      const focalY = e.clientY - rect.top;

      let deltaY = e.deltaY;
      if (e.deltaMode === 1) deltaY *= 24;
      const clampedDelta = Math.max(-160, Math.min(160, deltaY));
      const sensitivity = e.ctrlKey ? 0.01 : 0.0016;
      const scaleFactor = Math.exp(-clampedDelta * sensitivity);

      isFitModeRef.current = false;
      const next = computeZoomAroundPoint(
        transformRef.current,
        transformRef.current.zoom * scaleFactor,
        focalX,
        focalY
      );
      applyTransform(next, false);
    };

    vp.addEventListener('wheel', handleWheel, { passive: false });
    return () => vp.removeEventListener('wheel', handleWheel);
  }, [applyTransform]);

  // Recalculate Fit to Screen whenever viewport or tree content dimensions change
  useEffect(() => {
    const vp = viewportRef.current;
    const content = contentRef.current;
    if (!vp || !content) return;

    const handleResize = () => {
      if (isFitModeRef.current) {
        fitToScreen(false);
      }
    };

    // Initial fit on mount
    handleResize();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(handleResize);
      observer.observe(vp);
      observer.observe(content);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [fitToScreen]);

  // Global mouse move/up listeners while dragging so cursor can leave canvas safely
  useEffect(() => {
    const handleWindowMouseMove = (e: MouseEvent) => {
      const ds = dragStateRef.current;
      if (!ds.active) return;

      const dx = e.clientX - ds.startClientX;
      const dy = e.clientY - ds.startClientY;

      if (!ds.hasDragged && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
        ds.hasDragged = true;
        suppressClickRef.current = true;
        isFitModeRef.current = false;
        setIsDragging(true);
      }

      if (ds.hasDragged) {
        applyTransform(
          {
            zoom: transformRef.current.zoom,
            panX: ds.startPanX + dx,
            panY: ds.startPanY + dy,
          },
          false
        );
      }
    };

    const handleWindowMouseUp = () => {
      const ds = dragStateRef.current;
      if (!ds.active) return;
      const didDrag = ds.hasDragged;
      ds.active = false;
      ds.hasDragged = false;
      setIsDragging(false);

      if (didDrag) {
        scheduleClickUnsuppress();
      }
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    window.addEventListener('blur', handleWindowMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
      window.removeEventListener('blur', handleWindowMouseUp);
    };
  }, [applyTransform, scheduleClickUnsuppress]);

  // Clean up any pending timer on unmount
  useEffect(() => {
    return () => {
      if (clearClickTimerRef.current !== null) {
        window.clearTimeout(clearClickTimerRef.current);
      }
    };
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (isInteractiveControl(e.target)) return;

    dragStateRef.current = {
      active: true,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPanX: transformRef.current.panX,
      startPanY: transformRef.current.panY,
      hasDragged: false,
    };
  }, []);

  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const t1 = e.touches[0];
      const t2 = e.touches[1];

      dragStateRef.current.active = false;
      suppressClickRef.current = true;
      isFitModeRef.current = false;

      pinchStateRef.current = {
        active: true,
        lastDist: getTouchDistance(t1, t2),
        lastMidX: (t1.clientX + t2.clientX) / 2 - rect.left,
        lastMidY: (t1.clientY + t2.clientY) / 2 - rect.top,
      };
      return;
    }

    if (e.touches.length === 1) {
      if (isInteractiveControl(e.target)) return;
      const t = e.touches[0];
      dragStateRef.current = {
        active: true,
        startClientX: t.clientX,
        startClientY: t.clientY,
        startPanX: transformRef.current.panX,
        startPanY: transformRef.current.panY,
        hasDragged: false,
      };
    }
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    const vp = viewportRef.current;
    if (!vp) return;

    if (e.touches.length === 2 && pinchStateRef.current.active) {
      const rect = vp.getBoundingClientRect();
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const newDist = getTouchDistance(t1, t2);
      const midX = (t1.clientX + t2.clientX) / 2 - rect.left;
      const midY = (t1.clientY + t2.clientY) / 2 - rect.top;

      const ps = pinchStateRef.current;
      if (ps.lastDist > 0) {
        const pinchRatio = newDist / ps.lastDist;
        const shifted = {
          ...transformRef.current,
          panX: transformRef.current.panX + (midX - ps.lastMidX),
          panY: transformRef.current.panY + (midY - ps.lastMidY),
        };
        const next = computeZoomAroundPoint(shifted, shifted.zoom * pinchRatio, midX, midY);
        applyTransform(next, false);
      }

      ps.lastDist = newDist;
      ps.lastMidX = midX;
      ps.lastMidY = midY;
      return;
    }

    if (e.touches.length === 1 && dragStateRef.current.active) {
      const ds = dragStateRef.current;
      const t = e.touches[0];
      const dx = t.clientX - ds.startClientX;
      const dy = t.clientY - ds.startClientY;

      if (!ds.hasDragged && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
        ds.hasDragged = true;
        suppressClickRef.current = true;
        isFitModeRef.current = false;
        setIsDragging(true);
      }

      if (ds.hasDragged) {
        applyTransform(
          {
            zoom: transformRef.current.zoom,
            panX: ds.startPanX + dx,
            panY: ds.startPanY + dy,
          },
          false
        );
      }
    }
  }, [applyTransform]);

  const handleTouchEnd = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStateRef.current.active = false;
    }

    if (e.touches.length === 0) {
      const didDrag = dragStateRef.current.hasDragged || suppressClickRef.current;
      dragStateRef.current.active = false;
      dragStateRef.current.hasDragged = false;
      setIsDragging(false);
      if (didDrag) {
        scheduleClickUnsuppress();
      }
    }
  }, [scheduleClickUnsuppress]);

  const handleClickCapture = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.stopPropagation();
      e.preventDefault();
      suppressClickRef.current = false;
    }
  }, []);

  const zoomPercent = Math.round(viewport.zoom * 100);

  return {
    viewportRef,
    contentRef,
    viewport,
    zoomPercent,
    canZoomIn: viewport.zoom < MAX_TREE_ZOOM - 0.001,
    canZoomOut: viewport.zoom > MIN_TREE_ZOOM + 0.001,
    isDragging,
    zoomIn,
    zoomOut,
    fitToScreen,
    resetView,
    canvasHandlers: {
      onMouseDown: handleMouseDown,
      onTouchStart: handleTouchStart,
      onTouchMove: handleTouchMove,
      onTouchEnd: handleTouchEnd,
      onTouchCancel: handleTouchEnd,
      onClickCapture: handleClickCapture,
    },
  };
}
