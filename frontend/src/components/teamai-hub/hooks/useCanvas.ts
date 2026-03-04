import React, { useState, useCallback, useRef, useEffect } from 'react';

interface CanvasState {
    zoom: number;
    panX: number;
    panY: number;
}

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.1;

export function useCanvas() {
    const [state, setState] = useState<CanvasState>({ zoom: 1, panX: 0, panY: 0 });
    const containerRef = useRef<HTMLDivElement>(null);
    const isPanningRef = useRef(false);
    const lastPosRef = useRef({ x: 0, y: 0 });
    const panButtonRef = useRef<number | null>(null);

    // Ctrl + Scroll → Zoom
    const handleWheel = useCallback((e: WheelEvent) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        e.stopPropagation();

        const container = containerRef.current;
        if (!container) return;

        const rect = container.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        setState(prev => {
            const direction = e.deltaY < 0 ? 1 : -1;
            const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, prev.zoom + direction * ZOOM_STEP));
            const ratio = newZoom / prev.zoom;

            // Zoom toward mouse position
            const newPanX = mouseX - (mouseX - prev.panX) * ratio;
            const newPanY = mouseY - (mouseY - prev.panY) * ratio;

            return { zoom: newZoom, panX: newPanX, panY: newPanY };
        });
    }, []);

    // Middle mouse or Space+Left → Pan start
    const handlePointerDown = useCallback((e: React.PointerEvent) => {
        // Middle mouse button (1)
        if (e.button === 1) {
            e.preventDefault();
            isPanningRef.current = true;
            panButtonRef.current = 1;
            lastPosRef.current = { x: e.clientX, y: e.clientY };
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            return;
        }
        // Left click on canvas background for panning (not on a node)
        if (e.button === 0 && (e.target as HTMLElement).dataset.canvasBg === 'true') {
            e.preventDefault();
            isPanningRef.current = true;
            panButtonRef.current = 0;
            lastPosRef.current = { x: e.clientX, y: e.clientY };
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }
    }, []);

    const handlePointerMove = useCallback((e: React.PointerEvent) => {
        if (!isPanningRef.current) return;
        e.preventDefault();

        const dx = e.clientX - lastPosRef.current.x;
        const dy = e.clientY - lastPosRef.current.y;
        lastPosRef.current = { x: e.clientX, y: e.clientY };

        setState(prev => ({
            ...prev,
            panX: prev.panX + dx,
            panY: prev.panY + dy,
        }));
    }, []);

    const handlePointerUp = useCallback((e: React.PointerEvent) => {
        if (isPanningRef.current && (e.button === panButtonRef.current || e.button === -1)) {
            isPanningRef.current = false;
            panButtonRef.current = null;
        }
    }, []);

    // Attach non-passive wheel listener
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        el.addEventListener('wheel', handleWheel, { passive: false });
        return () => el.removeEventListener('wheel', handleWheel);
    }, [handleWheel]);

    const zoomIn = useCallback(() => {
        setState(prev => {
            const newZoom = Math.min(MAX_ZOOM, prev.zoom + ZOOM_STEP * 2);
            const container = containerRef.current;
            if (!container) return { ...prev, zoom: newZoom };
            const rect = container.getBoundingClientRect();
            const cx = rect.width / 2;
            const cy = rect.height / 2;
            const ratio = newZoom / prev.zoom;
            return { zoom: newZoom, panX: cx - (cx - prev.panX) * ratio, panY: cy - (cy - prev.panY) * ratio };
        });
    }, []);

    const zoomOut = useCallback(() => {
        setState(prev => {
            const newZoom = Math.max(MIN_ZOOM, prev.zoom - ZOOM_STEP * 2);
            const container = containerRef.current;
            if (!container) return { ...prev, zoom: newZoom };
            const rect = container.getBoundingClientRect();
            const cx = rect.width / 2;
            const cy = rect.height / 2;
            const ratio = newZoom / prev.zoom;
            return { zoom: newZoom, panX: cx - (cx - prev.panX) * ratio, panY: cy - (cy - prev.panY) * ratio };
        });
    }, []);

    const resetView = useCallback(() => {
        setState({ zoom: 1, panX: 0, panY: 0 });
    }, []);

    const zoomPercent = Math.round(state.zoom * 100);

    return {
        containerRef,
        zoom: state.zoom,
        panX: state.panX,
        panY: state.panY,
        zoomPercent,
        zoomIn,
        zoomOut,
        resetView,
        isPanning: isPanningRef.current,
        handlers: {
            onPointerDown: handlePointerDown,
            onPointerMove: handlePointerMove,
            onPointerUp: handlePointerUp,
        },
    };
}
