import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Line, OrbitControls } from "@react-three/drei";
import { ArrowDown, ArrowUpRight, Sparkles } from "lucide-react";
import "./WhyGraphLanding.css";
import WhyGraphLandingAssistant from "./WhyGraphLandingAssistant";

type Point3 = [number, number, number];

const nodes: Point3[] = [
  [0, 1.15, 0], [0.95, 0.55, 0.25], [0.9, -0.55, -0.1],
  [0, -1.05, 0.3], [-0.95, -0.55, 0], [-0.95, 0.55, -0.2],
  [0, 0.15, 0.9], [0.25, 0.1, -0.9], [0.1, -0.2, 0.15],
];
const edges: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0],
  [0, 6], [1, 6], [2, 8], [3, 8], [4, 8], [5, 7],
  [6, 7], [6, 8], [7, 8], [0, 8], [1, 8], [4, 7],
];

function KnowledgeGraph() {
  const root = useRef<THREE.Group>(null);
  useFrame((state, delta) => {
    if (!root.current) return;

    const elapsed = state.clock.elapsedTime;
    root.current.rotation.y += Math.min(delta, 0.05) * 0.52;
    root.current.rotation.x = Math.sin(elapsed * 0.35) * 0.09;
    root.current.rotation.z = Math.sin(elapsed * 0.22) * 0.035;
  });

  return (
    <Float speed={1.45} rotationIntensity={0.12} floatIntensity={0.22}>
      <group ref={root}>
        <mesh>
          <icosahedronGeometry args={[1.08, 2]} />
          <meshBasicMaterial color="#8a70ce" wireframe transparent opacity={0.17} />
        </mesh>
        {edges.map(([a, b], index) => (
          <Line key={index} points={[nodes[a], nodes[b]]} color="#8068c4" transparent opacity={0.72} lineWidth={1.25} />
        ))}
        {nodes.map((position, index) => (
          <mesh key={index} position={position}>
            <sphereGeometry args={[index === 8 ? 0.12 : 0.082, 24, 24]} />
            <meshStandardMaterial
              color={index === 8 ? "#34264f" : index % 2 ? "#b8a4ef" : "#8e78d2"}
              emissive={index === 8 ? "#7755b5" : "#8068c4"}
              emissiveIntensity={0.65}
              roughness={0.25}
            />
          </mesh>
        ))}
        <mesh scale={1.38}>
          <sphereGeometry args={[1, 32, 32]} />
          <meshBasicMaterial color="#a995e8" wireframe transparent opacity={0.055} />
        </mesh>
      </group>
    </Float>
  );
}

const chapters = [
  {
    word: "REMEMBER.",
    number: "01",
    label: "YOUR KNOWLEDGE, GATHERED",
    title: "Everything worth remembering, in one place.",
    body: "Bring notes, bookmarks and ideas into a private knowledge space that you can explore.",
  },
  {
    word: "CONNECT.",
    number: "02",
    label: "THE SPACE BETWEEN IDEAS",
    title: "See the relationships you might miss.",
    body: "Follow the links between people, topics, sources and decisions in your own graph.",
  },
  {
    word: "UNDERSTAND.",
    number: "03",
    label: "EVIDENCE OVER GUESSWORK",
    title: "Find the why behind what you know.",
    body: "Ask questions, inspect supporting evidence and trace answers back to recorded context.",
  },
];

const clamp = (value: number) => Math.max(0, Math.min(1, value));

export default function WhyGraphLanding() {
  const track = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!track.current) return;

        const scrollTop = window.scrollY;
        const trackTop = track.current.getBoundingClientRect().top + scrollTop;
        const distance = Math.max(1, track.current.offsetHeight - window.innerHeight);
        const nextProgress = clamp((scrollTop - trackTop) / distance);

        setProgress(nextProgress);
      });
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const chapterIndex = Math.min(2, Math.floor(progress * 3.15));
  const chapter = chapters[chapterIndex];
  const introOpacity = 1 - clamp(progress / 0.2);
  const chapterOpacity = clamp((progress - 0.13) / 0.12);
  const chapterOut = 1;

  return (
    <main className="wg-drift">
      <div className="wg-drift-track" ref={track}>
        <section className="wg-drift-view">
          <div className="wg-drift-sky" />
          <div className="wg-drift-orbit wg-drift-orbit-a" />
          <div className="wg-drift-orbit wg-drift-orbit-b" />
          <header className="wg-drift-header">
            <a className="wg-drift-logo" href="#" aria-label="WhyGraph home">
              <span className="wg-drift-logo-icon"><img src="/whygraph-logo.png.jpg" alt="WhyGraph" /></span>
              <span>WHYGRAPH<span className="wg-drift-logo-dot">.</span></span>
            </a>
            <nav>
              <a href="#story">THE IDEA</a>
              <a href="#features">CAPABILITIES</a>
              <a className="wg-drift-enter" href="#app">OPEN WORKSPACE <ArrowUpRight size={15} /></a>
            </nav>
          </header>

          <div className="wg-drift-hero-copy" style={{ opacity: introOpacity }}>
            <span className="wg-drift-eyebrow"><Sparkles size={14} /> A PERSONAL KNOWLEDGE GRAPH</span>
            <h1>Your memories<br />have <em>connections.</em></h1>
            <p>Discover the people, ideas and decisions behind everything you know.</p>
            <a href="#story" className="wg-drift-scroll">SCROLL TO EXPLORE <ArrowDown size={15} /></a>
          </div>

          <div className="wg-drift-3d" aria-label="Animated 3D knowledge graph">
            <Canvas frameloop="always" camera={{ position: [0, 0, 4.8], fov: 42 }} dpr={[1, 1.7]} gl={{ alpha: true, antialias: true }}>
              <ambientLight intensity={1.5} />
              <pointLight position={[3, 3, 4]} intensity={24} color="#d8c8ff" />
              <pointLight position={[-3, -2, 2]} intensity={12} color="#8b78d7" />
              <KnowledgeGraph />
              <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.8} />
            </Canvas>
            <span className="wg-drift-graph-label">A LIVING MAP OF YOUR IDEAS</span>
          </div>

          <div className="wg-drift-word-wrap">
            <div className="wg-drift-word" key={`${chapter.word}-${chapterIndex}`}>{chapter.word}</div>
          </div>

          <div className="wg-drift-chapter" key={chapter.number} style={{ opacity: chapterOpacity * chapterOut }}>
            <span>{chapter.number} / 03&nbsp;&nbsp; {chapter.label}</span>
            <h2>{chapter.title}</h2>
            <p>{chapter.body}</p>
          </div>

          <div className="wg-drift-progress" aria-label={`Chapter ${chapter.number} of 3`}>
            {chapters.map((item, index) => (
              <span key={item.number} className={index === chapterIndex ? "active" : ""}>{item.number}</span>
            ))}
          </div>

          <div className="wg-drift-footerline">
            <span>PRIVATE BY DESIGN</span>
            <span>POWERED BY YOUR LOCAL RELATE GRAPH</span>
            <a href="#app">ENTER WHYGRAPH <ArrowUpRight size={14} /></a>
          </div>
        </section>
      </div>

      <section className="wg-drift-story" id="story">
        <div className="wg-drift-story-inner">
          <span className="wg-drift-eyebrow">A DIFFERENT WAY TO REMEMBER</span>
          <h2>Not another place<br />to store information.</h2>
          <p>WhyGraph connects your notes, people, ideas and decisions, so you can explore not only what you know, but why it matters.</p>
          <div className="wg-drift-story-mark">W<span>.</span></div>
        </div>
      </section>

      <section className="wg-drift-features" id="features">
        <article><span>01 / ASK</span><h3>Ask your graph.</h3><p>Ask questions and inspect the evidence behind each answer.</p></article>
        <article><span>02 / EXPLORE</span><h3>See the connections.</h3><p>Explore people, notes, decisions and topics as a connected graph.</p></article>
        <article><span>03 / OWN</span><h3>Your knowledge stays yours.</h3><p>Work with your local Relate database on your own device.</p></article>
      </section>

      <footer className="wg-drift-footer">
        <a className="wg-drift-logo" href="#">WHYGRAPH<span className="wg-drift-logo-dot">.</span></a>
        <span>YOUR MEMORIES HAVE CONNECTIONS.</span>
        <a href="#app">OPEN WORKSPACE <ArrowUpRight size={14} /></a>
      </footer>
          <WhyGraphLandingAssistant />
    </main>
  );
}






