"use client";

import * as React from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { HeroSvgFallback } from "./hero-svg-fallback";

function createFourPointSparkleShape(radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const c = radius * 0.18;
  shape.moveTo(0, radius);
  shape.quadraticCurveTo(c, c, radius, 0);
  shape.quadraticCurveTo(c, -c, 0, -radius);
  shape.quadraticCurveTo(-c, -c, -radius, 0);
  shape.quadraticCurveTo(-c, c, 0, radius);
  return shape;
}

function SparkleSculpture({
  reducedMotion,
  isDragging,
  dragRotation,
  isSmallScreen,
}: {
  reducedMotion: boolean;
  isDragging: React.MutableRefObject<boolean>;
  dragRotation: React.MutableRefObject<{ x: number; y: number }>;
  isSmallScreen: boolean;
}) {
  const groupRef = React.useRef<THREE.Group>(null);
  const sparkleRef = React.useRef<THREE.Mesh>(null);
  const pearlRingRef = React.useRef<THREE.Group>(null);
  const miniSparklesRef = React.useRef<THREE.Group>(null);

  const sparkleGeometry = React.useMemo(() => {
    const shape = createFourPointSparkleShape(1.35);
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 5,
      curveSegments: 24,
    });
    geom.center();
    return geom;
  }, []);

  const miniSparkleGeometry = React.useMemo(() => {
    const shape = createFourPointSparkleShape(0.11);
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: 10,
    });
    geom.center();
    return geom;
  }, []);

  React.useEffect(() => {
    return () => {
      sparkleGeometry.dispose();
      miniSparkleGeometry.dispose();
    };
  }, [sparkleGeometry, miniSparkleGeometry]);

  const pearls = React.useMemo(() => {
    const count = isSmallScreen ? 16 : 26;
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2;
      const r = 2.18;
      const size = 0.045 + ((i * 7) % 5) * 0.011;
      return {
        x: Math.cos(angle) * r,
        y: Math.sin(angle) * r,
        z: Math.sin(angle * 2) * 0.08,
        size,
      };
    });
  }, [isSmallScreen]);

  const miniSparkles = React.useMemo(() => {
    const count = isSmallScreen ? 12 : 20;
    return Array.from({ length: count }, (_, i) => {
      const phi = (i / count) * Math.PI * 2;
      const dist = 1.65 + ((i * 13) % 7) * 0.16;
      return {
        x: Math.cos(phi) * dist,
        y: Math.sin(phi * 1.3) * (dist * 0.78),
        z: ((i % 5) - 2) * 0.32,
        scale: 0.65 + (i % 4) * 0.22,
        phase: i * 0.7,
      };
    });
  }, [isSmallScreen]);

  useFrame((state, delta) => {
    if (!groupRef.current || !sparkleRef.current || !pearlRingRef.current) return;

    if (reducedMotion) {
      groupRef.current.rotation.set(0.08, -0.15, 0);
      return;
    }

    const t = state.clock.getElapsedTime();

    // Pointer parallax + drag rotation
    const targetX = dragRotation.current.x + state.pointer.y * 0.18;
    const targetY = dragRotation.current.y + state.pointer.x * 0.26;
    groupRef.current.rotation.x = THREE.MathUtils.lerp(
      groupRef.current.rotation.x,
      targetX,
      Math.min(1, delta * 4)
    );
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      targetY,
      Math.min(1, delta * 4)
    );

    if (!isDragging.current) {
      sparkleRef.current.rotation.y += delta * 0.35;
      sparkleRef.current.position.y = Math.sin(t * 1.4) * 0.09;
    }

    pearlRingRef.current.rotation.z += delta * 0.14;

    if (miniSparklesRef.current) {
      miniSparklesRef.current.children.forEach((child, idx) => {
        const item = miniSparkles[idx];
        if (!item) return;
        child.position.y = item.y + Math.sin(t * 1.1 + item.phase) * 0.08;
        child.rotation.z = t * 0.4 + item.phase;
      });
    }
  });

  return (
    <group ref={groupRef}>
      {/* Large flattened blush sphere/disc behind the sparkle */}
      <mesh position={[0, 0, -0.75]} scale={[1.95, 1.95, 0.26]}>
        <sphereGeometry args={[1, 48, 48]} />
        <meshStandardMaterial
          color="#F4DCDC"
          roughness={0.62}
          metalness={0.02}
        />
      </mesh>

      {/* Extruded deep teal four-point sparkle */}
      <mesh ref={sparkleRef} geometry={sparkleGeometry}>
        <meshPhysicalMaterial
          color="#2C4A4A"
          roughness={0.18}
          metalness={0.12}
          clearcoat={0.9}
          clearcoatRoughness={0.12}
        />
      </mesh>

      {/* Tilted ring of orbiting white pearl spheres */}
      <group ref={pearlRingRef} rotation={[0.92, -0.35, 0.2]}>
        {pearls.map((p, idx) => (
          <mesh key={idx} position={[p.x, p.y, p.z]}>
            <sphereGeometry args={[p.size, 16, 16]} />
            <meshStandardMaterial
              color="#FFFFFF"
              roughness={0.22}
              metalness={0.05}
            />
          </mesh>
        ))}
      </group>

      {/* Floating blush-deep mini sparkles */}
      <group ref={miniSparklesRef}>
        {miniSparkles.map((s, idx) => (
          <mesh
            key={idx}
            geometry={miniSparkleGeometry}
            position={[s.x, s.y, s.z]}
            scale={s.scale}
          >
            <meshStandardMaterial
              color="#E9BFC0"
              roughness={0.35}
              metalness={0.1}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

class WebGLErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export default function HeroSparkleCanvas() {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [inView, setInView] = React.useState(true);
  const [webglReady, setWebglReady] = React.useState<boolean | null>(null);
  const [reducedMotion, setReducedMotion] = React.useState(false);
  const [isSmallScreen, setIsSmallScreen] = React.useState(false);

  const isDragging = React.useRef(false);
  const prevPointer = React.useRef({ x: 0, y: 0 });
  const dragRotation = React.useRef({ x: 0.08, y: -0.15 });

  React.useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(motionQuery.matches);
    const onMotionChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    motionQuery.addEventListener("change", onMotionChange);

    const screenQuery = window.matchMedia("(max-width: 640px)");
    setIsSmallScreen(screenQuery.matches);
    const onScreenChange = (e: MediaQueryListEvent) => setIsSmallScreen(e.matches);
    screenQuery.addEventListener("change", onScreenChange);

    // Check WebGL availability cleanly
    try {
      const canvas = document.createElement("canvas");
      const gl =
        canvas.getContext("webgl2") ||
        canvas.getContext("webgl") ||
        canvas.getContext("experimental-webgl");
      setWebglReady(Boolean(gl));
    } catch {
      setWebglReady(false);
    }

    return () => {
      motionQuery.removeEventListener("change", onMotionChange);
      screenQuery.removeEventListener("change", onScreenChange);
    };
  }, []);

  React.useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
      },
      { threshold: 0.05 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  if (webglReady === false) {
    return <HeroSvgFallback />;
  }

  return (
    <WebGLErrorBoundary fallback={<HeroSvgFallback />}>
      <div
        ref={containerRef}
        aria-hidden="true"
        onPointerDown={(e) => {
          isDragging.current = true;
          prevPointer.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!isDragging.current) return;
          const dx = e.clientX - prevPointer.current.x;
          const dy = e.clientY - prevPointer.current.y;
          prevPointer.current = { x: e.clientX, y: e.clientY };
          dragRotation.current.y += dx * 0.008;
          dragRotation.current.x = THREE.MathUtils.clamp(
            dragRotation.current.x + dy * 0.008,
            -0.65,
            0.65
          );
        }}
        onPointerUp={() => {
          isDragging.current = false;
        }}
        onPointerLeave={() => {
          isDragging.current = false;
        }}
        className="relative h-[320px] w-full cursor-grab active:cursor-grabbing touch-pan-y sm:h-[420px] lg:h-[480px]"
      >
        {webglReady === null ? (
          <HeroSvgFallback />
        ) : (
          <Canvas
            dpr={[1, 2]}
            frameloop={inView ? (reducedMotion ? "demand" : "always") : "never"}
            camera={{ position: [0, 0, 6.2], fov: 40 }}
            gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
          >
            <ambientLight intensity={1.15} />
            <directionalLight position={[4, 5, 5]} intensity={1.8} color="#FFFFFF" />
            <pointLight position={[-4, -2, 3]} intensity={1.6} color="#F4DCDC" />
            <SparkleSculpture
              reducedMotion={reducedMotion}
              isDragging={isDragging}
              dragRotation={dragRotation}
              isSmallScreen={isSmallScreen}
            />
          </Canvas>
        )}
      </div>
    </WebGLErrorBoundary>
  );
}
