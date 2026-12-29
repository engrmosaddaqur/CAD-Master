import React, { useEffect, useRef, useState } from 'react';
import { WebGL2CadLayer, isWebGL2Supported } from '../../engine/webgl2Renderer';
import type { BlockDefinition, CadEntity, Layer, TextStyle, ViewportCamera } from '../../engine/types';

interface StudioWebGL2OverlayProps {
  /** Keeps the WebGL2 context and GPU vertex buffer warm (e.g., >= 5000 entities in Model space). */
  enabled: boolean;
  /** Displays the GPU layer on top of the 2D canvas during active panning for instant frame times. */
  visible: boolean;
  entities: CadEntity[];
  layers: Layer[];
  blocks?: Record<string, BlockDefinition>;
  textStyles?: TextStyle[];
  linetypeScale?: number;
  selectedIds?: ReadonlySet<string>;
  selectionColor?: string;
  lightBg: boolean;
  bgColor?: string;
  camera: ViewportCamera;
}

/**
 * Hardware-accelerated WebGL2 fast geometry layer kept warm on high-entity-count
 * drawings (200k-500k line segments) and displayed seamlessly during panning.
 */
export const StudioWebGL2Overlay: React.FC<StudioWebGL2OverlayProps> = ({
  enabled,
  visible,
  entities,
  layers,
  blocks,
  textStyles,
  linetypeScale,
  selectedIds,
  selectionColor,
  lightBg,
  bgColor,
  camera,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const layerRef = useRef<WebGL2CadLayer | null>(null);
  const [size, setSize] = useState({ width: 1, height: 1 });
  const [glReady, setGlReady] = useState(false);

  useEffect(() => {
    const el = canvasRef.current;
    if (!enabled || !el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !isWebGL2Supported() || !canvasRef.current) {
      setGlReady(false);
      return;
    }
    const glLayer = new WebGL2CadLayer(canvasRef.current);
    layerRef.current = glLayer.active ? glLayer : null;
    setGlReady(glLayer.active);
    return () => {
      layerRef.current?.dispose();
      layerRef.current = null;
      setGlReady(false);
    };
  }, [enabled]);

  useEffect(() => {
    const glLayer = layerRef.current;
    if (!enabled || !glReady || !glLayer || !glLayer.active) return;
    glLayer.uploadEntities(entities, layers, lightBg, {
      blocks,
      textStyles,
      linetypeScale,
      selectedIds,
      selectionColor,
    });
    if (visible) {
      glLayer.render(camera, size.width, size.height);
    }
  }, [enabled, glReady, entities, layers, blocks, textStyles, linetypeScale, selectedIds, selectionColor, lightBg]);

  useEffect(() => {
    const glLayer = layerRef.current;
    if (!enabled || !visible || !glReady || !glLayer || !glLayer.active) return;
    glLayer.render(camera, size.width, size.height);
  }, [enabled, visible, glReady, camera.panX, camera.panY, camera.zoom, size.width, size.height]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      width={Math.max(1, size.width)}
      height={Math.max(1, size.height)}
      aria-hidden="true"
      style={visible && glReady && bgColor ? { backgroundColor: bgColor } : undefined}
      className={`pointer-events-none absolute inset-0 w-full h-full block z-[4] ${
        visible && glReady ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
};
