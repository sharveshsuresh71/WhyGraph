import { useState, type FormEvent } from "react";
import { useAuth } from "@clerk/react";
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  LoaderCircle,
  Network
} from "lucide-react";

const API = (
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8000"
).replace(/\/$/, "");

type Evidence = Record<string, unknown>;

type Reply = {
  answer: string;
  evidence?: Evidence[];
  provider?: string;
  confidence?: string;
};

export default function WhyGraphLandingAssistant() {
  const { getToken } = useAuth();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<
    { role: "user" | "assistant"; content: string; data?: Reply }[]
  >([
    {
      role: "assistant",
      content:
        "Hello! I'm WhyGraph AI. Ask me about your recorded notes, people, decisions and knowledge connections."
    }
  ]);

  async function ask(event: FormEvent) {
    event.preventDefault();

    const prompt = question.trim();
    if (!prompt || loading) return;

    setQuestion("");
    setError("");
    setMessages(prev => [
      ...prev,
      { role: "user", content: prompt }
    ]);

    setLoading(true);

    try {
      const token = await getToken();
      if (!token) throw new Error("Sign in to ask questions about your private knowledge. Open the workspace to sign in.");
      const response = await fetch(`${API}/api/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ question: prompt })
      });

      const data: Reply = await response.json();

      if (!response.ok) {
        throw new Error(
          (data as any).detail || "Unable to reach WhyGraph AI."
        );
      }

      setMessages(prev => [
        ...prev,
        {
          role: "assistant",
          content: data.answer || "No answer was returned.",
          data
        }
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not connect to WhyGraph."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="wg-ai-root">
      {open && (
        <section
          className="wg-ai-panel"
          aria-label="WhyGraph AI assistant"
        >
          <header className="wg-ai-header">
            <div className="wg-ai-brand">
              <span className="wg-ai-icon">
                <Network size={19} />
              </span>
              <div>
                <strong>WhyGraph AI</strong>
                <small>
                  <span className="wg-ai-status-dot" />
                  Your knowledge assistant
                </small>
              </div>
            </div>
            <button
              type="button"
              className="wg-ai-close"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
            >
              <X size={19} />
            </button>
          </header>

          <div className="wg-ai-intro">
            <Sparkles size={16} />
            <span>ASK YOUR KNOWLEDGE GRAPH</span>
          </div>

          <div className="wg-ai-messages">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`wg-ai-message ${message.role}`}
              >
                {message.role === "assistant" && (
                  <span className="wg-ai-avatar">
                    <Sparkles size={14} />
                  </span>
                )}

                <div className="wg-ai-bubble">
                  <p>{message.content}</p>

                  {message.data?.provider && (
                    <small className="wg-ai-provider">
                      Powered by {message.data.provider}
                    </small>
                  )}

                  {message.data?.evidence &&
                    message.data.evidence.length > 0 && (
                    <div className="wg-ai-evidence">
                      <strong>Supporting evidence</strong>
                      {message.data.evidence.slice(0, 5).map(
                        (item, i) => (
                          <div key={i}>
                            {String(
                              item.evidence_note ||
                              item.title ||
                              item.person ||
                              item.decision ||
                              "Graph record"
                            )}
                          </div>
                        )
                      )}
                    </div>
                  )}

                  {message.data?.confidence ===
                    "insufficient_evidence" && (
                    <small className="wg-ai-provider">
                      Insufficient recorded evidence
                    </small>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="wg-ai-thinking">
                <LoaderCircle size={16} className="wg-ai-spin" />
                Exploring your knowledge graph...
              </div>
            )}
          </div>

          {error && (
            <div className="wg-ai-error">{error}</div>
          )}

          <form className="wg-ai-form" onSubmit={ask}>
            <input
              value={question}
              onChange={e => setQuestion(e.target.value)}
              placeholder="Ask about your knowledge..."
              aria-label="Ask WhyGraph AI"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={!question.trim() || loading}
              aria-label="Send question"
            >
              <Send size={17} />
            </button>
          </form>

          <div className="wg-ai-disclaimer">
            Answers are based on available graph records.
          </div>
        </section>
      )}

      <button
        type="button"
        className={`wg-ai-launcher ${open ? "is-open" : ""}`}
        onClick={() => setOpen(value => !value)}
        aria-label={open ? "Close WhyGraph AI" : "Open WhyGraph AI"}
      >
        {open ? <X size={22} /> : <MessageSquare size={22} />}
        {!open && <span>ASK WHYGRAPH AI</span>}
      </button>
    </div>
  );
}
