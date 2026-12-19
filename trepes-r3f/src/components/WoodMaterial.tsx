import { useMemo } from "react";
import * as THREE from "three";

/** Procedural warm oak/pine canvas texture — avoids flat purple defaults. */
export function useWoodTexture(seed = 1, warm = true) {
  return useMemo(() => {
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const base = warm ? "#c9a66b" : "#b08968";
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);

    let s = seed * 9973;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };

    for (let i = 0; i < 48; i++) {
      const x = rnd() * size;
      const alpha = 0.04 + rnd() * 0.1;
      ctx.strokeStyle = `rgba(90, 55, 28, ${alpha})`;
      ctx.lineWidth = 0.6 + rnd() * 2.2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      let y = 0;
      while (y < size) {
        y += 8 + rnd() * 18;
        ctx.lineTo(x + (rnd() - 0.5) * 6, y);
      }
      ctx.stroke();
    }

    // Subtle rings / knots
    for (let k = 0; k < 3; k++) {
      const cx = rnd() * size;
      const cy = rnd() * size;
      const r = 8 + rnd() * 18;
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
      g.addColorStop(0, "rgba(120, 70, 35, 0.25)");
      g.addColorStop(1, "rgba(120, 70, 35, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, [seed, warm]);
}

export function WoodMaterial({
  color,
  seed = 1,
  selected = false,
}: {
  color: string;
  seed?: number;
  selected?: boolean;
}) {
  const map = useWoodTexture(seed, true);
  return (
    <meshStandardMaterial
      color={selected ? "#f0c070" : color}
      map={map}
      roughness={0.72}
      metalness={0.02}
      emissive={selected ? "#8a5a20" : "#000000"}
      emissiveIntensity={selected ? 0.35 : 0}
    />
  );
}
