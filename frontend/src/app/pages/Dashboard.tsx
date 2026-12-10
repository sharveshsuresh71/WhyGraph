import { useEffect, useState } from "react";
import { useAuth, UserButton } from "@clerk/react";
import {
  ArrowUpRight, Bell, BookOpen, BrainCircuit, ChevronDown, CircleHelp,
  Clock3, Command, FileText, GitBranch, HeartPulse, LayoutDashboard,
  Lightbulb, Menu, Network, Plus, Search, Settings, ShieldCheck,
  Sparkles, Upload, Users, Waypoints, X,
} from "lucide-react";
import GraphScene from "../components/GraphScene";
import WorkspacePages from "./WorkspacePages";
import "./driftlab.css";

const navigation = [
  { title: "Workspace", items: [
    { name: "Overview", icon: LayoutDashboard },
    { name: "Ask WhyGraph", icon: BrainCircuit },
    { name: "Explore Graph", icon: Network },
    { name: "Decision Timeline", icon: Clock3 },
  ]},
  { title: "Knowledge", items: [
    { name: "My Knowledge", icon: BookOpen },
    { name: "People", icon: Users },
    { name: "Forgotten Connections", icon: Waypoints },
  ]},
  { title: "Manage", items: [
    { name: "Import Data", icon: Upload },
    { name: "Graph Health", icon: HeartPulse },
    { name: "Settings", icon: Settings },
  ]},
];

export default function Dashboard() {
  const { getToken } = useAuth();
  const [active, setActive] = useState("Overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [dashboardData, setDashboardData] = useState({
    entities: { persons: 0, notes: 0, topics: 0, decisions: 0, sources: 0 },
    connections: 0, total_entities: 0, database: "connecting", data_mode: "local",
  });

  useEffect(() => {
    const controller = new AbortController();
    const loadDashboard = async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Sign in to load your workspace.");
        const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"}/api/dashboard`, {
          signal: controller.signal,
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error("Dashboard API unavailable");
        const data = await response.json();
        setDashboardData(data);
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") console.error("WhyGraph dashboard:", error);
      }
    };
    void loadDashboard();
    return () => controller.abort();
  }, [getToken]);

  const stats = [
    { label: "Knowledge items", value: String(dashboardData.total_entities), icon: FileText, tone: "blue" },
    { label: "People", value: String(dashboardData.entities.persons), icon: Users, tone: "green" },
    { label: "Connections", value: String(dashboardData.connections), icon: GitBranch, tone: "orange" },
    { label: "Decisions", value: String(dashboardData.entities.decisions), icon: Lightbulb, tone: "purple" },
  ];

  return (
    <main className="wgo-app">
      <aside className={`wgo-sidebar ${sidebarOpen ? "is-open" : ""}`}>
        <div className="wgo-brand">
          <span className="wgo-brand-mark"><Network size={19} /></span>
          <span>WhyGraph</span>
          <button className="wgo-close" onClick={() => setSidebarOpen(false)} aria-label="Close navigation"><X size={18}/></button>
        </div>
        <button className="wgo-workspace">
          <span className="wgo-workspace-mark">W</span>
          <span><strong>My Workspace</strong><small>Personal graph</small></span>
          <ChevronDown size={15}/>
        </button>
        <nav className="wgo-nav">
          {navigation.map((section) => (
            <section className="wgo-nav-section" key={section.title}>
              <p>{section.title}</p>
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button key={item.name}
                    className={`wgo-nav-link ${active === item.name ? "active" : ""}`}
                    onClick={() => { setActive(item.name); setSidebarOpen(false); }}>
                    <Icon size={17}/><span>{item.name}</span>
                  </button>
                );
              })}
            </section>
          ))}
        </nav>
        <div className="wgo-sidebar-footer">
          <div className="wgo-local"><ShieldCheck size={16}/><span>Local-first workspace</span><i/></div>
          <button className="wgo-profile">
            <span className="wgo-profile-mark">W</span>
            <span><strong>My Profile</strong><small>Personal account</small></span>
            <Settings size={16}/>
          </button>
        </div>
      </aside>

      {sidebarOpen && <button className="wgo-overlay" onClick={() => setSidebarOpen(false)} aria-label="Close navigation"/>}

      <section className="wgo-main">
        <header className="wgo-topbar">
          <div className="wgo-top-left">
            <button className="wgo-menu" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu size={19}/></button>
            <span>Workspace</span><b>/</b><strong>{active}</strong>
          </div>
          <div className="wgo-top-actions">
            <button className="wgo-search"><Search size={16}/><span>Search your knowledge</span><kbd><Command size={11}/> K</kbd></button>
            <button className="wgo-top-icon" aria-label="Help"><CircleHelp size={18}/></button>
            <button className="wgo-top-icon" aria-label="Notifications"><Bell size={18}/></button>
            <UserButton />
          </div>
        </header>

        <div className="wgo-content">
          {active === "Overview" ? (
            <div className="wgo-overview">
              <section className="wgo-hero">
                <div className="wgo-hero-copy">
                  <div className="wgo-eyebrow"><Sparkles size={13}/> YOUR KNOWLEDGE, CONNECTED</div>
                  <h1>Make sense of <span>what you know.</span></h1>
                  <p>See the people, ideas and decisions behind your knowledge.</p>
                </div>
                <div className="wgo-hero-art" aria-hidden="true">
                  <span className="wgo-orbit orbit-one"/><span className="wgo-orbit orbit-two"/>
                  <span className="wgo-art-node node-a"/><span className="wgo-art-node node-b"/>
                  <span className="wgo-art-node node-c"/><span className="wgo-art-node node-d"/>
                  <span className="wgo-art-line line-a"/><span className="wgo-art-line line-b"/>
                  <span className="wgo-art-line line-c"/>
                </div>
                <button className="wgo-primary" onClick={() => setActive("Import Data")}><Plus size={16}/> Import knowledge</button>
              </section>

              <section className="wgo-stats" aria-label="Knowledge graph statistics">
                {stats.map((stat) => {
                  const Icon = stat.icon;
                  return <article className="wgo-stat" key={stat.label}>
                    <span className={`wgo-stat-icon ${stat.tone}`}><Icon size={17}/></span>
                    <span className="wgo-stat-copy"><strong>{stat.value}</strong><small>{stat.label}</small></span>
                    <span className="wgo-stat-live"><i/> Live</span>
                  </article>;
                })}
              </section>

              <section className="wgo-main-grid">
                <article className="wgo-panel wgo-graph-panel">
                  <div className="wgo-panel-head">
                    <div><span className="wgo-panel-label">VISUAL EXPLORER</span><h2>Your knowledge graph</h2></div>
                    <button className="wgo-link" onClick={() => setActive("Explore Graph")}>Explore graph <ArrowUpRight size={15}/></button>
                  </div>
                  <div className="wgo-graph-stage"><GraphScene/></div>
                  <div className="wgo-legend">
                    <span><i className="person"/> People</span><span><i className="topic"/> Topics</span>
                    <span><i className="decision"/> Decisions</span><span><i className="source"/> Sources</span>
                  </div>
                </article>

                <article className="wgo-ask-panel">
                  <div className="wgo-ask-top"><span className="wgo-ask-mark"><BrainCircuit size={19}/></span><span className="wgo-panel-label">THINK BEYOND SEARCH</span></div>
                  <h2>Ask the question behind the <em>question.</em></h2>
                  <p>Trace ideas, people, decisions and the evidence connecting them.</p>
                  <form onSubmit={(event) => { event.preventDefault(); if (question.trim()) setActive("Ask WhyGraph"); }}>
                    <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Why did I choose Postgres?"/>
                    <button type="submit" aria-label="Ask WhyGraph"><ArrowUpRight size={18}/></button>
                  </form>
                  <div className="wgo-try"><span>Try:</span><button onClick={() => setQuestion("What changed my mind?")}>What changed my mind?</button></div>
                  <div className="wgo-ask-foot"><ShieldCheck size={14}/> Answers grounded in your private graph</div>
                </article>
              </section>

              <section className="wgo-bottom-grid">
                <article className="wgo-panel wgo-explore-panel">
                  <div className="wgo-panel-head"><div><span className="wgo-panel-label">KEEP EXPLORING</span><h2>Go deeper into your graph</h2></div><Waypoints size={18}/></div>
                  <div className="wgo-actions">
                    <button onClick={() => setActive("Ask WhyGraph")}><span className="wgo-action-icon blue"><BrainCircuit size={17}/></span><span><strong>Ask a question</strong><small>Find the evidence behind an idea</small></span><ArrowUpRight size={15}/></button>
                    <button onClick={() => setActive("People")}><span className="wgo-action-icon green"><Users size={17}/></span><span><strong>Explore people</strong><small>Discover who connects your records</small></span><ArrowUpRight size={15}/></button>
                    <button onClick={() => setActive("Decision Timeline")}><span className="wgo-action-icon orange"><Clock3 size={17}/></span><span><strong>Review decisions</strong><small>See how your thinking evolved</small></span><ArrowUpRight size={15}/></button>
                  </div>
                </article>
                <article className="wgo-panel wgo-health-panel">
                  <div className="wgo-panel-head"><div><span className="wgo-panel-label">SYSTEM STATUS</span><h2>Graph health</h2></div><HeartPulse size={18}/></div>
                  <div className="wgo-health-status"><span className={`wgo-health-dot ${dashboardData.database === "connected" ? "online" : ""}`}/><span><strong>{dashboardData.database === "connected" ? "Neon is connected" : "Neon database"}</strong><small>{dashboardData.database}</small></span></div>
                  <div className="wgo-health-row"><span>Storage</span><strong>Neon PostgreSQL</strong></div>
                  <button className="wgo-link" onClick={() => setActive("Graph Health")}>View graph health <ArrowUpRight size={14}/></button>
                </article>
              </section>
              <div className="wgo-demo-note"><ShieldCheck size={14}/> Counts come from your your private graph. Demonstration records are identified in evidence views.</div>
            </div>
          ) : <WorkspacePages active={active} onBack={() => setActive("Overview")}/>}
        </div>
      </section>
    </main>
  );
}

