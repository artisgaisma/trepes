import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, OrbitControls } from "@react-three/drei";
import type { LayerVisibility, SelectedPart, StairModel } from "../lib/types";
import { StairMeshes } from "./StairMeshes";

export function Scene3D({
  model,
  explode,
  layers,
  selectedId,
  onSelect,
}: {
  model: StairModel;
  explode: number;
  layers: LayerVisibility;
  selectedId: string | null;
  onSelect: (p: SelectedPart | null) => void;
}) {
  const targetX = (model.params.wallLength * 0.45) / 1000;
  const targetY = model.landingHeight / 1000;
  const targetZ = model.params.width / 1000;

  return (
    <div className="relative h-full w-full min-h-0 bg-gradient-to-b from-[#e8dfd0] to-[#d4c4a8]">
      <Canvas
        shadows
        camera={{
          position: [4.2, 2.4, 3.6],
          fov: 42,
          near: 0.05,
          far: 80,
        }}
        onPointerMissed={() => onSelect(null)}
      >
        <color attach="background" args={["#e8dfd0"]} />
        <ambientLight intensity={0.55} />
        <directionalLight
          castShadow
          position={[6, 10, 4]}
          intensity={1.15}
          shadow-mapSize={[2048, 2048]}
          shadow-camera-far={40}
          shadow-camera-left={-6}
          shadow-camera-right={6}
          shadow-camera-top={6}
          shadow-camera-bottom={-6}
        />
        <hemisphereLight args={["#fff6e8", "#8a7a60", 0.35]} />
        <StairMeshes
          model={model}
          explode={explode}
          layers={layers}
          selectedId={selectedId}
          onSelect={onSelect}
        />
        <ContactShadows
          position={[0, 0.001, 0]}
          opacity={0.35}
          scale={12}
          blur={2.2}
          far={8}
        />
        <Environment preset="warehouse" environmentIntensity={0.35} />
        <OrbitControls
          makeDefault
          target={[targetX, targetY, targetZ]}
          enablePan
          screenSpacePanning
          minPolarAngle={0.05}
          maxPolarAngle={Math.PI - 0.05}
          minDistance={1.2}
          maxDistance={14}
        />
      </Canvas>
      <p className="pointer-events-none absolute bottom-2 right-3 m-0 text-[10px] text-[#6b6258]/70">
        Left drag: orbit · Right / middle drag: pan (incl. up/down) · Wheel: zoom
      </p>
    </div>
  );
}
