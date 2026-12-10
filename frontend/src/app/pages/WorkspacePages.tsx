import { useEffect, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { useAuth } from "@clerk/react";
import {
  Activity, ArrowDownLeft, ArrowRight, ArrowUpRight, BookOpen, BrainCircuit,
  CheckCircle2, Clock3, Database, Download, FileText, GitBranch, Info,
  Link2, LockKeyhole, Network, Plus, RefreshCw, Search, ShieldCheck,
  Sparkles, Upload, Users, Waypoints, XCircle,
} from "lucide-react";
import GraphScene from "../components/GraphScene";

const API = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

type GraphNode = {
  id: string;
  type: string;
  label: string;
  properties: Record<string, any>;
};
type GraphEdge = {
  id: string;
  source: string;
  target: string;
  relationship: string;
  properties: Record<string, any>;
};
type Graph = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  node_count: number;
  relationship_count: number;
};
type Note = {
  id: string;
  title: string;
  content: string;
  source_type?: string;
  created_at?: string;
  confidence?: string;
};
type Answer = {
  answer: string;
  confidence?: string;
  evidence?: Array<{ person?: string; decision?: string; evidence_note?: string; evidence?: string }>;
  cypher?: string;
  data_notice?: string;
};

function PageHeading({
  eyebrow, title, description, icon: Icon, action,
}: {
  eyebrow: string; title: string; description: string;
  icon: typeof Network; action?: ReactNode;
}) {
  return (
    <div className="wg-page-heading">
      <div className="wg-page-heading-copy">
        <div className="wg-page-eyebrow"><span className="wg-eyebrow-icon"><Icon size={15} /></span>{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action && <div className="wg-page-heading-action">{action}</div>}
    </div>
  );
}

function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`wg-panel ${className}`}>{children}</section>;
}

function EmptyState({ icon: Icon, title, description }: { icon: typeof Search; title: string; description: string }) {
  return (
    <div className="wg-empty-state wg-empty-modern">
      <span className="wg-empty-icon"><Icon size={21} /></span>
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}

function MetaPill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "violet" | "green" | "amber" }) {
  return <span className={`wg-meta-pill ${tone}`}>{children}</span>;
}

export default function WorkspacePages({
  active,
  onBack,
}: {
  active: string;
  onBack: () => void;
}) {
  const { getToken } = useAuth();
  const apiFetch = async (url: string, init: RequestInit = {}) => {
    const token = await getToken();
    if (!token) throw new Error("Your sign-in session is unavailable. Please sign in again.");
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    return fetch(url, { ...init, headers });
  };
  const [question, setQuestion] = useState("Why did I choose Postgres?");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [askLoading, setAskLoading] = useState(false);
  const [askError, setAskError] = useState("");

  const [notes, setNotes] = useState<Note[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [noteError, setNoteError] = useState("");

  const [graph, setGraph] = useState<Graph | null>(null);
  const [graphLoading, setGraphLoading] = useState(false);
  const [graphError, setGraphError] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const [importing, setImporting] = useState(false);
  const [exportError, setExportError] = useState("");

  async function loadGraph() {
    setGraphLoading(true);
    setGraphError("");
    try {
      const response = await apiFetch(`${API}/api/graph`);
      if (!response.ok) throw new Error("Could not load the private graph.");
      setGraph(await response.json());
    } catch (error) {
      setGraphError(error instanceof Error ? error.message : "Backend unavailable.");
    } finally {
      setGraphLoading(false);
    }
  }

  async function loadNotes() {
    setNotesLoading(true);
    setNoteError("");
    try {
      const response = await apiFetch(`${API}/api/notes`);
      if (!response.ok) throw new Error("Could not load saved notes.");
      const data = await response.json();
      setNotes(data.items || []);
    } catch (error) {
      setNoteError(error instanceof Error ? error.message : "Backend unavailable.");
    } finally {
      setNotesLoading(false);
    }
  }

  useEffect(() => {
    if (["Explore Graph", "People", "Decision Timeline", "Forgotten Connections", "Graph Health"].includes(active)) {
      void loadGraph();
    }
    if (active === "My Knowledge") void loadNotes();
  }, [active]);

  async function ask(event: FormEvent) {
    event.preventDefault();
    if (!question.trim() || askLoading) return;
    setAskLoading(true);
    setAskError("");
    setAnswer(null);
    try {
      const response = await apiFetch(`${API}/api/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Question failed.");
      setAnswer(data);
    } catch (error) {
      setAskError(error instanceof Error ? error.message : "Could not reach WhyGraph.");
    } finally {
      setAskLoading(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !content.trim() || saving) return;
    setSaving(true);
    setMessage("");
    setNoteError("");
    try {
      const response = await apiFetch(`${API}/api/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), content: content.trim(), source_type: "manual" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not save note.");
      setMessage(`Saved â€œ${title.trim()}â€ to your private graph.`);
      setTitle("");
      setContent("");
      await loadNotes();
    } catch (error) {
      setNoteError(error instanceof Error ? error.message : "Could not save note.");
    } finally {
      setSaving(false);
    }
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportMessage("");
    try {
      const text = await file.text();
      let entries: { title: string; content: string }[] = [];
      if (/\.(html?|htm)$/i.test(file.name)) {
        const doc = new DOMParser().parseFromString(text, "text/html");
        entries = Array.from(doc.querySelectorAll("a[href]"))
          .map((a, index) => ({
            title: (a.textContent || "").trim() || `Bookmark ${index + 1}`,
            content: `Bookmark URL: ${a.getAttribute("href") || ""}\nImported from: ${file.name}`,
          }))
          .filter(item => item.content.includes("http"));
      } else {
        const base = file.name.replace(/\.(md|markdown|txt)$/i, "");
        entries = [{ title: base || "Imported note", content: text }];
      }
      if (!entries.length) throw new Error("No importable notes or bookmarks were found.");
      let count = 0;
      for (const entry of entries) {
        const response = await apiFetch(`${API}/api/notes`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: entry.title.slice(0, 200),
            content: entry.content,
            source_type: /\.(html?|htm)$/i.test(file.name) ? "bookmark_import" : "file_import",
          }),
        });
        if (!response.ok) throw new Error(`Import stopped after ${count} record(s).`);
        count++;
      }
      setImportMessage(`Imported ${count} record(s) into your private Neon database.`);
    } catch (error) {
      setImportMessage(error instanceof Error ? error.message : "Import failed.");
    } finally {
      setImporting(false);
      event.target.value = "";
    }
  }

  async function exportGraph() {
    setExportError("");
    try {
      const response = await apiFetch(`${API}/api/graph`);
      if (!response.ok) throw new Error("Could not export graph.");
      const data = await response.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "whygraph-export.json";
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "Export failed.");
    }
  }

  const backButton = (
    <button className="wg-secondary-button wg-back-button" onClick={onBack}>
      <ArrowDownLeft size={16} /> Back to overview
    </button>
  );

  if (active === "Ask WhyGraph") {
    return (
      <div className="wg-page">
        <PageHeading eyebrow="CONNECTED CONTEXT" title="Ask WhyGraph" description="Ask about decisions, people and ideas in your local knowledge graph." icon={BrainCircuit} />
        <div className="wg-ask-layout">
          <Panel className="wg-ask-composer-panel">
            <div className="wg-panel-topline"><span className="wg-panel-icon violet"><Sparkles size={18} /></span><MetaPill tone="green"><span className="wg-status-dot" /> Connected graph</MetaPill></div>
            <div className="wg-composer-label">YOUR QUESTION</div>
            <form onSubmit={ask} className="wg-ask-form">
              <textarea value={question} onChange={e => setQuestion(e.target.value)} placeholder="Why did I make this decision?" rows={3} />
              <div className="wg-ask-form-footer">
                <span><LockKeyhole size={13} /> Queried against your your private graph</span>
                <button className="wg-primary-button" type="submit" disabled={askLoading || !question.trim()}>
                  {askLoading ? "Searching graphâ€¦" : "Ask graph"} <ArrowUpRight size={16} />
                </button>
              </div>
            </form>
            <div className="wg-suggestion-block">
              <span className="wg-field-caption">START WITH A QUESTION</span>
              <div className="wg-question-chips">
                {["Why did I choose Postgres?", "Who introduced the graph idea?", "What supports the local privacy decision?"].map(q => (
                  <button key={q} onClick={() => setQuestion(q)}>{q}<ArrowUpRight size={13} /></button>
                ))}
              </div>
            </div>
            {askError && <div className="wg-alert error"><XCircle size={17} />{askError}</div>}
          </Panel>
          <Panel className="wg-ask-aside">
            <div className="wg-aside-art"><div className="wg-orbit orbit-a"/><div className="wg-orbit orbit-b"/><span><Network size={31}/></span></div>
            <span className="wg-card-kicker">EVIDENCE, NOT GUESSES</span>
            <h2>Answers should show their work.</h2>
            <p>WhyGraph grounds responses in records and relationships it can retrieve. Review the evidence and query before drawing conclusions.</p>
            <div className="wg-aside-rule"><ShieldCheck size={16}/><span>Source-backed answers from your private graph</span></div>
            <div className="wg-aside-rule"><GitBranch size={16}/><span>Inspect supporting records and graph context</span></div>
          </Panel>
        </div>

        {answer && (
          <Panel className="wg-answer-panel">
            <div className="wg-answer-header">
              <div><span className="wg-card-kicker">ANSWER FROM YOUR GRAPH</span><h2>What the records say</h2></div>
              <MetaPill tone="violet">{answer.confidence || "Graph result"}</MetaPill>
            </div>
            <p className="wg-answer-text">{answer.answer}</p>
            <div className="wg-evidence-heading"><div><span className="wg-card-kicker">TRACEABLE SUPPORT</span><h3>Supporting evidence</h3></div><span className="wg-evidence-count">{answer.evidence?.length || 0} records</span></div>
            <div className="wg-evidence-grid">
              {answer.evidence?.map((item, index) => (
                <article className="wg-evidence-card" key={`${item.evidence_note || "evidence"}-${index}`}>
                  <div className="wg-evidence-index">0{index + 1}</div>
                  <div className="wg-evidence-content">
                    <MetaPill tone="violet">Evidence record</MetaPill>
                    <h4>{item.evidence_note || "Supporting note"}</h4>
                    <p>{item.evidence}</p>
                    <div className="wg-evidence-meta">{item.person && <span>{item.person}</span>}{item.decision && <span>{item.decision}</span>}</div>
                  </div>
                </article>
              ))}
            </div>
            {answer.cypher && <details className="wg-query-details"><summary><Database size={15}/> Inspect the Cypher query <span>+</span></summary><pre>{answer.cypher}</pre></details>}
            {answer.data_notice && <div className="wg-data-notice"><Info size={15}/>{answer.data_notice}</div>}
          </Panel>
        )}
        {!answer && !askLoading && <div className="wg-page-footnote"><Info size={14}/> Answers depend on the records currently present in your graph. Missing evidence is not inferred.</div>}
        {backButton}
      </div>
    );
  }

  if (active === "Explore Graph") {
    return (
      <div className="wg-page">
        <PageHeading eyebrow="VISUAL KNOWLEDGE MAP" title="Explore your connections" description="Move through the people, notes, decisions and topics stored in your private graph." icon={Network} action={<button className="wg-secondary-button" onClick={() => void loadGraph()}><RefreshCw size={15}/> Refresh graph</button>} />
        <div className="wg-inline-metrics">
          <div><span>Nodes</span><strong>{graph?.node_count ?? "â€”"}</strong></div>
          <div><span>Relationships</span><strong>{graph?.relationship_count ?? "â€”"}</strong></div>
          <div><span>Storage</span><strong>Neon PostgreSQL</strong></div>
        </div>
        <Panel className="wg-explorer-panel">
          <div className="wg-explorer-toolbar"><div><span className="wg-card-kicker">LIVE GRAPH VIEW</span><h2>Your knowledge universe</h2></div><MetaPill tone="green"><span className="wg-status-dot"/> {graphLoading ? "Refreshing" : graphError ? "Connection issue" : "Graph view"}</MetaPill></div>
          <GraphScene />
          <div className="wg-graph-legend"><span><i className="person"/> People</span><span><i className="topic"/> Topics</span><span><i className="decision"/> Decisions</span><span><i className="source"/> Sources</span></div>
          {graphError && <div className="wg-alert error"><XCircle size={16}/>{graphError}</div>}
          <p className="wg-graph-caption">The visualization uses records returned by your private graph API. Select and rotate the scene to inspect the network.</p>
        </Panel>
        {backButton}
      </div>
    );
  }

  if (active === "My Knowledge") {
    return (
      <div className="wg-page">
        <PageHeading eyebrow="YOUR PRIVATE LIBRARY" title="My Knowledge" description="Capture an idea, decision or useful piece of context in your persistent private graph." icon={BookOpen} />
        <div className="wg-knowledge-layout">
          <Panel className="wg-note-editor">
            <div className="wg-panel-heading"><div><span className="wg-card-kicker">CAPTURE SOMETHING</span><h2>New knowledge note</h2></div><span className="wg-panel-icon violet"><Plus size={18}/></span></div>
            <form onSubmit={save}>
              <label className="wg-form-label" htmlFor="wg-note-title">Title</label>
              <input id="wg-note-title" className="wg-field" value={title} onChange={e => setTitle(e.target.value)} placeholder="Give this note a clear title" required maxLength={200}/>
              <label className="wg-form-label" htmlFor="wg-note-content">Your note</label>
              <textarea id="wg-note-content" className="wg-field wg-note-textarea" value={content} onChange={e => setContent(e.target.value)} placeholder="Write an idea, decision, connection or context worth rememberingâ€¦" required rows={7} maxLength={100000}/>
              <div className="wg-editor-footer"><span>{content.length.toLocaleString()} / 100,000 characters</span><button className="wg-primary-button" type="submit" disabled={saving || !title.trim() || !content.trim()}>{saving ? "Savingâ€¦" : "Save to graph"}<Plus size={16}/></button></div>
            </form>
            {message && <div className="wg-alert success"><CheckCircle2 size={17}/>{message}</div>}
            {noteError && <div className="wg-alert error"><XCircle size={17}/>{noteError}</div>}
            <div className="wg-editor-privacy"><LockKeyhole size={14}/> Saved to your local WhyGraph backend.</div>
          </Panel>
          <div className="wg-notes-column">
            <div className="wg-list-heading"><div><span className="wg-card-kicker">YOUR RECORDS</span><h2>Saved notes <span>{notes.length}</span></h2></div><button className="wg-icon-action" onClick={() => void loadNotes()} aria-label="Refresh notes"><RefreshCw size={16}/></button></div>
            {notesLoading && <div className="wg-loading-line"><span/>Loading notes from Neonâ€¦</div>}
            {noteError && <div className="wg-alert error"><XCircle size={16}/>{noteError}</div>}
            {!notesLoading && notes.length === 0 && <Panel><EmptyState icon={FileText} title="Your library is ready" description="Create your first note. It will appear here after it is saved to Neon."/></Panel>}
            {notes.map(note => (
              <article className="wg-note-card" key={note.id}>
                <div className="wg-note-card-top"><span className="wg-note-type-icon"><FileText size={17}/></span><MetaPill tone="violet">{note.source_type || "note"}</MetaPill></div>
                <h3>{note.title}</h3><p>{note.content}</p>
                <div className="wg-note-meta"><span>{note.created_at ? new Date(note.created_at).toLocaleString() : "Saved locally"}</span><span>{note.confidence || "Unspecified confidence"}</span></div>
              </article>
            ))}
          </div>
        </div>
        <div className="wg-page-footnote"><Info size={14}/> The graph may also contain fictional demonstration records, clearly identified in evidence views.</div>
        {backButton}
      </div>
    );
  }

  if (active === "People") {
    const people = graph?.nodes.filter(n => n.type === "Person") || [];
    const edges = graph?.edges || [];
    return (
      <div className="wg-page">
        <PageHeading eyebrow="PEOPLE IN YOUR GRAPH" title="People" description="See the people represented in your records and the relationships attached to them." icon={Users} action={<button className="wg-secondary-button" onClick={() => void loadGraph()}><RefreshCw size={15}/> Refresh</button>}/>
        {graphError && <div className="wg-alert error"><XCircle size={16}/>{graphError}</div>}
        {graphLoading && <div className="wg-loading-line"><span/>Reading people from Neonâ€¦</div>}
        <div className="wg-people-grid">
          {people.map(person => {
            const links = edges.filter(e => e.source === person.id || e.target === person.id);
            return (
              <article className="wg-person-card" key={person.id}>
                <div className="wg-person-card-top"><span className="wg-person-avatar">{person.label.slice(0,1).toUpperCase()}</span><MetaPill tone={person.properties.demo ? "amber" : "violet"}>{person.properties.demo ? "Demo record" : "Graph record"}</MetaPill></div>
                <h3>{person.label}</h3><p className="wg-person-subtitle">{links.length} recorded connection{links.length === 1 ? "" : "s"}</p>
                <div className="wg-connection-list">
                  {links.map(edge => {
                    const otherId = edge.source === person.id ? edge.target : edge.source;
                    const other = graph?.nodes.find(n => n.id === otherId);
                    return <div className="wg-connection-row" key={edge.id}><span>{edge.relationship.replaceAll("_", " ")}</span><strong>{other?.label || otherId}</strong></div>;
                  })}
                  {links.length === 0 && <span className="wg-muted-copy">No linked records found.</span>}
                </div>
                {person.properties.confidence && <div className="wg-person-confidence">Confidence Â· {person.properties.confidence}</div>}
              </article>
            );
          })}
        </div>
        {!graphLoading && people.length === 0 && <Panel><EmptyState icon={Users} title="No people in the graph yet" description="People will appear here when person records and relationships are added to Neon."/></Panel>}
        {backButton}
      </div>
    );
  }

  if (active === "Decision Timeline") {
    const decisions = graph?.nodes.filter(n => n.type === "Decision") || [];
    const edges = graph?.edges || [];
    return (
      <div className="wg-page">
        <PageHeading eyebrow="DECISION CONTEXT" title="Decision records" description="Review recorded decisions alongside the notes, people and topics connected to them." icon={Clock3} action={<MetaPill tone="amber">Not date-sorted</MetaPill>}/>
        <div className="wg-notice-banner"><Info size={17}/><span>Chronological timestamps are not available for every current record. Entries are shown as connected decision records, not as a verified timeline.</span></div>
        <div className="wg-decision-list">
          {decisions.map((decision, index) => {
            const links = edges.filter(e => e.source === decision.id || e.target === decision.id);
            return (
              <article className="wg-decision-card" key={decision.id}>
                <div className="wg-decision-index">{String(index + 1).padStart(2,"0")}</div>
                <div className="wg-decision-body"><div className="wg-decision-meta"><MetaPill tone="violet">Decision</MetaPill>{decision.properties.confidence && <span>{decision.properties.confidence}</span>}{decision.properties.demo && <MetaPill tone="amber">Fictional demo</MetaPill>}</div>
                  <h3>{decision.label}</h3>{decision.properties.reason && <p>{decision.properties.reason}</p>}
                  <div className="wg-decision-links"><span className="wg-field-caption">CONNECTED CONTEXT</span>{links.length ? links.map(edge => {
                    const otherId = edge.source === decision.id ? edge.target : edge.source;
                    const other = graph?.nodes.find(n => n.id === otherId);
                    return <span className="wg-decision-link" key={edge.id}><Link2 size={13}/>{edge.relationship.replaceAll("_", " ")}<b>{other?.label || otherId}</b></span>;
                  }) : <span className="wg-muted-copy">No connected records.</span>}</div>
                </div>
              </article>
            );
          })}
        </div>
        {!graphLoading && decisions.length === 0 && <Panel><EmptyState icon={Clock3} title="No decision records yet" description="Decisions will appear when they are stored in your knowledge graph."/></Panel>}
        {graphError && <div className="wg-alert error"><XCircle size={16}/>{graphError}</div>}
        {backButton}
      </div>
    );
  }

  if (active === "Forgotten Connections") {
    const nodes = graph?.nodes || [];
    const edges = graph?.edges || [];
    const isolated = nodes.map(node => ({ node, degree: edges.filter(e => e.source === node.id || e.target === node.id).length })).filter(item => item.degree <= 1);
    return (
      <div className="wg-page">
        <PageHeading eyebrow="CONNECTION DISCOVERY" title="Forgotten connections" description="Find records with few graph links that may be worth reviewing or connecting." icon={Waypoints} action={<button className="wg-secondary-button" onClick={() => void loadGraph()}><RefreshCw size={15}/> Recheck</button>}/>
        <div className="wg-notice-banner"><Info size={17}/><span>This is a simple graph-degree heuristic. A low connection count does not mean you have forgotten something.</span></div>
        <div className="wg-inline-metrics"><div><span>Review candidates</span><strong>{isolated.length}</strong></div><div><span>Graph records</span><strong>{nodes.length}</strong></div><div><span>Method</span><strong>Degree â‰¤ 1</strong></div></div>
        <div className="wg-review-grid">
          {isolated.map(({ node, degree }) => (
            <article className="wg-review-card" key={node.id}>
              <div className="wg-review-card-top"><MetaPill tone="violet">{node.type}</MetaPill><span>{degree} connection{degree === 1 ? "" : "s"}</span></div>
              <h3>{node.label}</h3>
              {node.properties.content && <p>{node.properties.content}</p>}
              <div className="wg-review-footer"><span>{node.properties.demo ? "Fictional demo record" : "Graph record"}</span><span>Review suggested</span></div>
            </article>
          ))}
        </div>
        {!graphLoading && isolated.length === 0 && <Panel><EmptyState icon={GitBranch} title="No low-connectivity records" description="Every current graph record has more than one connection, based on the available graph data."/></Panel>}
        {graphError && <div className="wg-alert error"><XCircle size={16}/>{graphError}</div>}
        {backButton}
      </div>
    );
  }

  if (active === "Graph Health") {
    const nodes = graph?.nodes || [];
    const edges = graph?.edges || [];
    const types = ["Person", "Note", "Topic", "Decision", "Source"];
    const maxType = Math.max(1, ...types.map(type => nodes.filter(n => n.type === type).length));
    const relationTypes = [...new Set(edges.map(edge => edge.relationship))];
    const maxRelation = Math.max(1, ...relationTypes.map(type => edges.filter(e => e.relationship === type).length));
    return (
      <div className="wg-page">
        <PageHeading eyebrow="DATABASE INSPECTION" title="Graph health" description="A structural snapshot of the graph returned by your private Neon API." icon={Activity} action={<button className="wg-secondary-button" onClick={() => void loadGraph()}><RefreshCw size={15}/> Refresh metrics</button>}/>
        {graphError && <div className="wg-alert error"><XCircle size={16}/>{graphError}</div>}
        {graphLoading && <div className="wg-loading-line"><span/>Checking graph structureâ€¦</div>}
        {graph && <>
          <div className="wg-health-metrics">
            <article><span className="wg-health-metric-icon violet"><Network size={18}/></span><span className="wg-field-caption">TOTAL NODES</span><strong>{graph.node_count}</strong><small>Records in the graph</small></article>
            <article><span className="wg-health-metric-icon blue"><GitBranch size={18}/></span><span className="wg-field-caption">RELATIONSHIPS</span><strong>{graph.relationship_count}</strong><small>Recorded graph edges</small></article>
            <article><span className="wg-health-metric-icon green"><Activity size={18}/></span><span className="wg-field-caption">AVERAGE DEGREE</span><strong>{nodes.length ? (2 * edges.length / nodes.length).toFixed(2) : "0.00"}</strong><small>Links per node, average</small></article>
          </div>
          <div className="wg-health-grid">
            <Panel><div className="wg-panel-heading"><div><span className="wg-card-kicker">NODE DISTRIBUTION</span><h2>Record types</h2></div><Database size={18}/></div>
              <div className="wg-bar-list">{types.map(type => { const count = nodes.filter(n => n.type === type).length; return <div className="wg-bar-row" key={type}><div><span>{type}</span><strong>{count}</strong></div><div className="wg-bar-track"><i style={{width:`${count / maxType * 100}%`}}/></div></div>; })}</div>
            </Panel>
            <Panel><div className="wg-panel-heading"><div><span className="wg-card-kicker">EDGE DISTRIBUTION</span><h2>Relationship types</h2></div><GitBranch size={18}/></div>
              {relationTypes.length ? <div className="wg-bar-list">{relationTypes.map(type => { const count = edges.filter(e => e.relationship === type).length; return <div className="wg-bar-row" key={type}><div><span>{type.replaceAll("_", " ")}</span><strong>{count}</strong></div><div className="wg-bar-track"><i style={{width:`${count / maxRelation * 100}%`}}/></div></div>; })}</div> : <p className="wg-muted-copy">No relationships recorded.</p>}
            </Panel>
          </div>
          <div className="wg-page-footnote"><Info size={14}/> These counts describe graph structure. They do not independently verify the truth or quality of relationships.</div>
        </>}
        {backButton}
      </div>
    );
  }

  if (active === "Import Data") {
    return (
      <div className="wg-page">
        <PageHeading eyebrow="BRING YOUR CONTEXT TOGETHER" title="Import data" description="Add Markdown notes, plain text files or exported browser bookmarks to your private graph." icon={Upload}/>
        <div className="wg-import-layout">
          <Panel className="wg-import-main">
            <div className="wg-upload-illustration"><span><Upload size={27}/></span><i/><i/><i/></div>
            <h2>Choose a file to import</h2>
            <p className="wg-import-description">Select a file from your device. Its contents are read in this browser and sent to your local WhyGraph backend.</p>
            <label className={`wg-file-drop ${importing ? "is-loading" : ""}`}>
              <input type="file" accept=".md,.markdown,.txt,.html,.htm" onChange={importFile} disabled={importing}/>
              <span className="wg-file-button"><Upload size={16}/> {importing ? "Importing fileâ€¦" : "Browse files"}</span>
              <span className="wg-file-hint">or choose a file from your computer</span>
            </label>
            <div className="wg-supported-formats"><span>SUPPORTED FORMATS</span><MetaPill>MD</MetaPill><MetaPill>TXT</MetaPill><MetaPill>HTML bookmarks</MetaPill></div>
            {importMessage && <div className={`wg-alert ${importMessage.startsWith("Imported") ? "success" : "error"}`}>{importMessage.startsWith("Imported") ? <CheckCircle2 size={17}/> : <XCircle size={17} />}{importMessage}</div>}
          </Panel>
          <Panel className="wg-import-aside">
            <span className="wg-card-kicker">IMPORT BEHAVIOUR</span><h2>What happens to your file?</h2>
            <div className="wg-import-step"><span>01</span><div><strong>Read locally</strong><p>The selected file is opened by your browser.</p></div></div>
            <div className="wg-import-step"><span>02</span><div><strong>Convert to records</strong><p>Text files become notes. HTML links become bookmark notes.</p></div></div>
            <div className="wg-import-step"><span>03</span><div><strong>Save to Neon</strong><p>Records are sent to the WhyGraph API.</p></div></div>
            <div className="wg-notice-banner compact"><Info size={16}/><span>Current import stores notes and bookmarks. It does not automatically extract entities or relationships.</span></div>
          </Panel>
        </div>
        {backButton}
      </div>
    );
  }

  if (active === "Settings") {
    return (
      <div className="wg-page">
        <PageHeading eyebrow="PRIVACY AND CONTROL" title="Settings" description="Understand where your knowledge lives and export the graph when you need it." icon={ShieldCheck}/>
        <div className="wg-settings-grid">
          <Panel className="wg-setting-card"><span className="wg-setting-icon green"><LockKeyhole size={20}/></span><span className="wg-card-kicker">STORAGE</span><h2>Local-first by design</h2><p>WhyGraph connects to the private Neon database through the configured backend. The current workflow does not require a cloud account.</p><MetaPill tone="green">Local backend</MetaPill></Panel>
          <Panel className="wg-setting-card"><span className="wg-setting-icon violet"><Database size={20}/></span><span className="wg-card-kicker">GRAPH ENGINE</span><h2>Neon database</h2><p>Your graph nodes and relationships are stored in the persistent Neon PostgreSQL database used by the backend.</p><button className="wg-text-action" onClick={() => void loadGraph()}>Check graph status <ArrowRight size={15}/></button>{graph && <MetaPill tone="green">{graph.node_count} nodes Â· {graph.relationship_count} edges</MetaPill>}</Panel>
          <Panel className="wg-setting-card wg-export-card"><span className="wg-setting-icon blue"><Download size={20}/></span><span className="wg-card-kicker">PORTABILITY</span><h2>Export your graph</h2><p>Download the current graph response as a JSON file containing the available nodes and relationships.</p><button className="wg-primary-button" onClick={() => void exportGraph()}>Export JSON <Download size={16}/></button>{exportError && <div className="wg-alert error"><XCircle size={15}/>{exportError}</div>}</Panel>
        </div>
        <Panel className="wg-transparency-panel"><div className="wg-panel-icon violet"><Info size={18}/></div><div><h3>Data transparency</h3><p>The demonstration graph includes fictional sample records. Imported and manually created notes are saved as graph records. Review evidence labels before treating demo content as personal history.</p></div></Panel>
        {backButton}
      </div>
    );
  }

  return (
    <div className="wg-page">
      <PageHeading eyebrow="WHYGRAPH WORKSPACE" title={active} description="Choose a workspace area from the navigation to explore your knowledge graph." icon={Network}/>
      {backButton}
    </div>
  );
}



