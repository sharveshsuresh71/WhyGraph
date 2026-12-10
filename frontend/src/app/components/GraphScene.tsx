
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { useAuth } from "@clerk/react";
import type { Group } from "three";
import { Canvas } from "@react-three/fiber";
import { Float, Html, Line, OrbitControls, Stars } from "@react-three/drei";

type GraphNode = {
  id: string | number;
  type: string;
  label: string;
};

type GraphEdge = {
  id: string;
  source: string | number;
  target: string | number;
  relationship: string;
};

type GraphResponse = {
  nodes: GraphNode[];
  edges: GraphEdge[];
};

const colors: Record<string, string> = {
  Person: "#a78bfa",
  Note: "#38bdf8",
  Topic: "#34d399",
  Decision: "#fbbf24",
  Source: "#fb7185",
};

function getPosition(index: number): [number, number, number] {
  const angle = index * 2.399963;
  const radius = 1.4 + (index % 4) * 0.48;
  const height = Math.sin(index * 1.7) * 1.15;
  return [
    Math.cos(angle) * radius,
    height,
    Math.sin(angle) * radius,
  ];
}

function GraphPoint({
  node,
  position,
}: {
  node: GraphNode;
  position: [number, number, number];
}) {
  const color = colors[node.type] || "#94a3b8";

  return (
    <Float speed={1.2} rotationIntensity={0.25} floatIntensity={0.35}>
      <group position={position}>
        <mesh>
          <sphereGeometry args={[0.12, 24, 24]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={1.1}
            roughness={0.3}
          />
        </mesh>
        <Html center distanceFactor={9} style={{ pointerEvents: "none" }}>
          <div
            style={{
              color: "#e2e8f0",
              fontSize: "10px",
              whiteSpace: "nowrap",
              background: "rgba(8, 15, 32, 0.72)",
              padding: "3px 6px",
              borderRadius: "5px",
              border: "1px solid rgba(148,163,184,0.2)",
            }}
          >
            {node.label}
          </div>
        </Html>
      </group>
    </Float>
  );
}

function GraphLinks({
  edges,
  positions,
}: {
  edges: GraphEdge[];
  positions: Map<string, [number, number, number]>;
}) {
  return (
    <>
      {edges.map((edge) => {
        const start = positions.get(String(edge.source));
        const end = positions.get(String(edge.target));

        if (!start || !end) return null;

        return (
          <Line
            key={edge.id}
            points={[start, end]}
            color="#38bdf8"
            lineWidth={1}
            transparent
            opacity={0.42}
          />
        );
      })}
    </>
  );
}

function GraphMotion({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null);

  useFrame(({ clock }, delta) => {
    if (!group.current) return;

    group.current.rotation.y += Math.min(delta, 0.05) * 0.12;
    group.current.rotation.x = Math.sin(clock.elapsedTime * 0.25) * 0.035;
  });

  return <group ref={group}>{children}</group>;
}

export default function GraphScene() {
  const { getToken } = useAuth();
  const [graph, setGraph] = useState<GraphResponse>({
    nodes: [],
    edges: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Sign in to load your graph.");
        const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"}/api/graph`, {
          signal: controller.signal,
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          throw new Error(`Graph API returned ${response.status}`);
        }
        const data = await response.json() as GraphResponse;
        setGraph(data);
        setError("");
      } catch (err) {
        if (err instanceof Error && err.name !== "AbortError") setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [getToken]);

  const positions = useMemo(() => {
    const map = new Map<string, [number, number, number]>();

    graph.nodes.forEach((node, index) => {
      map.set(String(node.id), getPosition(index));
    });

    return map;
  }, [graph.nodes]);

  if (loading) {
    return <div style={{ minHeight: 300, display: "grid", placeItems: "center", color: "#94a3b8" }}>Loading your knowledge graphâ€¦</div>;
  }

  if (error || graph.nodes.length === 0) {
    return <div style={{ minHeight: 300, display: "grid", placeItems: "center", color: "#fda4af" }}>Graph unavailable: {error || "No graph records found"}</div>;
  }

  return (
    <div style={{ width: "100%", height: "100%", minHeight: 360, position: "relative" }}>
      <div style={{ position: "absolute", zIndex: 2, top: 10, left: 12, color: "#94a3b8", fontSize: 11 }}>
        {graph.nodes.length} nodes Â· {graph.edges.length} relationships Â· Live Neon data
      </div>

      <Canvas camera={{ position: [0, 1.5, 8], fov: 48 }}>
        <ambientLight intensity={0.7} />
        <pointLight position={[5, 5, 5]} intensity={1.4} />
        <Stars radius={45} depth={30} count={900} factor={2} fade />

        <GraphMotion>
          <GraphLinks edges={graph.edges} positions={positions} />

        {graph.nodes.map((node) => {
          const position = positions.get(String(node.id));
          if (!position) return null;

          return (
            <GraphPoint
              key={String(node.id)}
              node={node}
              position={position}
            />
          );
        })}
          </GraphMotion>

        <OrbitControls
          enablePan
          enableZoom
          minDistance={4}
          maxDistance={16}
          autoRotate={false}
        />
      </Canvas>
    </div>
  );
}


