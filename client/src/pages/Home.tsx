import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDashed,
  ClipboardCheck,
  FileAudio,
  FileImage,
  FileText,
  Filter,
  Headphones,
  LockKeyhole,
  MessageSquareText,
  PackageCheck,
  Play,
  ShieldCheck,
  Sparkles,
  UserRound,
  Volume2,
  WalletCards,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  decisionLabel,
  demoCases,
  formatLabel,
  type Decision,
  type InputFormat,
  type RuleCheck,
  type TransactionCase,
} from "../../../shared/transactions";

const formatIcons: Record<InputFormat, typeof FileText> = {
  whatsapp: MessageSquareText,
  voice: Headphones,
  photo: FileImage,
  pdf: FileText,
};

const decisionMeta: Record<Decision, { className: string; icon: typeof CheckCircle2 }> = {
  approved: { className: "status-ready", icon: CheckCircle2 },
  partial: { className: "status-partial", icon: PackageCheck },
  clarify: { className: "status-clarify", icon: CircleDashed },
  hold: { className: "status-held", icon: LockKeyhole },
};

function formatMoney(value: number | null) {
  if (value === null) return "—";
  return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

function Confidence({ value, compact = false }: { value: number; compact?: boolean }) {
  const percent = Math.round(value * 100);
  return (
    <div className={compact ? "confidence confidence-compact" : "confidence"}>
      <div className="confidence-head">
        <span>{compact ? "Match" : "Agent confidence"}</span>
        <strong>{percent}%</strong>
      </div>
      <div className="confidence-track"><span style={{ width: `${percent}%` }} /></div>
    </div>
  );
}

function RuleRow({ rule }: { rule: RuleCheck }) {
  const icon = rule.status === "pass" ? <Check size={13} /> : rule.status === "warn" ? <AlertTriangle size={13} /> : <X size={13} />;
  return (
    <div className={`rule-row rule-${rule.status}`}>
      <div className="rule-icon">{icon}</div>
      <div className="rule-copy">
        <div className="rule-topline"><span>{rule.label}</span><strong>{rule.value}</strong></div>
        <p>{rule.detail}</p>
      </div>
    </div>
  );
}

function SourceIcon({ format, size = 16 }: { format: InputFormat; size?: number }) {
  const Icon = formatIcons[format];
  return <Icon size={size} strokeWidth={1.9} />;
}

function CaseCard({ item, selected, onSelect, approved }: { item: TransactionCase; selected: boolean; onSelect: () => void; approved: boolean }) {
  const meta = decisionMeta[item.decision];
  const DecisionIcon = meta.icon;
  return (
    <button className={`case-card ${selected ? "case-card-selected" : ""}`} onClick={onSelect}>
      <div className="case-card-topline">
        <span className="case-channel"><SourceIcon format={item.inputFormat} size={15} /> {formatLabel[item.inputFormat]}</span>
        <span className={`case-status ${meta.className}`}><DecisionIcon size={13} /> {approved ? "Approved" : decisionLabel[item.decision]}</span>
      </div>
      <div className="case-customer">{item.customer}</div>
      <div className="case-preview">{item.sourcePreview.split("\n")[0]}</div>
      <div className="case-card-footer"><span>{item.language}</span><span>{item.receivedAt}</span><ChevronRight size={14} /></div>
    </button>
  );
}

function WorkflowRail({ item, approved }: { item: TransactionCase; approved: boolean }) {
  const steps = [
    { label: "Received", detail: formatLabel[item.inputFormat], state: "done" },
    { label: "Understood", detail: `${item.items.length} line items`, state: "done" },
    { label: "Decision", detail: approved ? "Approved" : item.decisionTitle, state: approved ? "done" : item.decision === "hold" || item.decision === "clarify" ? "attention" : "done" },
    { label: item.decision === "clarify" ? "Ask buyer" : item.decision === "hold" ? "Finance review" : "Commit gate", detail: approved ? "Recorded" : item.decision === "approved" ? "Human approval" : item.decision === "partial" ? "Human approval" : "No commit", state: approved ? "done" : "next" },
  ];
  return (
    <div className="workflow-rail">
      {steps.map((step, index) => (
        <div className={`workflow-step workflow-${step.state}`} key={step.label}>
          <div className="workflow-node">{step.state === "done" ? <Check size={13} /> : index + 1}</div>
          <div><strong>{step.label}</strong><span>{step.detail}</span></div>
          {index < steps.length - 1 && <div className="workflow-line" />}
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const [selectedId, setSelectedId] = useState(demoCases[0].id);
  const [approved, setApproved] = useState<Record<string, boolean>>({});
  const [approving, setApproving] = useState(false);
  const [running, setRunning] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const [filter, setFilter] = useState<"all" | Decision>("all");
  const [notice, setNotice] = useState("Synthetic demo mode · SIE trace boundary connected");

  const item = demoCases.find((entry) => entry.id === selectedId) ?? demoCases[0];
  const visibleCases = useMemo(() => filter === "all" ? demoCases : demoCases.filter((entry) => entry.decision === filter), [filter]);
  const selectedApproved = Boolean(approved[item.id]);
  const readyCount = demoCases.filter((entry) => entry.decision === "approved" || entry.decision === "partial").length;
  const actionLabel = selectedApproved ? "Approval recorded" : item.decision === "hold" ? "Blocked by policy" : item.decision === "clarify" ? "Awaiting buyer" : item.decision === "partial" ? "Approve split reservation" : "Approve reservation";
  const canApprove = !selectedApproved && (item.decision === "approved" || item.decision === "partial");

  const runAgent = () => {
    setRunning(true);
    setNotice("Running intake → extraction → matching → rules → guard");
    window.setTimeout(() => {
      setRunning(false);
      setNotice("Run complete · evidence chain refreshed just now");
    }, 900);
  };

  const approveSelected = async () => {
    if (!canApprove) return;
    setApproving(true);
    try {
      const response = await fetch(`/api/transactions/${item.id}/approve`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ actor: "AR" }) });
      const payload = await response.json() as { ok?: boolean; error?: string };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? "Approval rejected");
      setApproved((current) => ({ ...current, [item.id]: true }));
      setNotice(`Approval recorded for ${item.id} · reservation is now commit-ready`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Approval rejected by server policy");
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark"><span /><span /></div>
          <div><div className="brand-name">vyapar<span>flow</span></div><div className="brand-kicker">TRANSACTION DESK</div></div>
        </div>

        <div className="workspace-switcher"><div className="workspace-avatar">KS</div><div><span>Workspace</span><strong>Kaveri Supply Co.</strong></div><ChevronRight size={15} /></div>

        <div className="sidebar-section-label">Workspace</div>
        <nav className="side-nav">
          <button className="nav-item nav-item-active"><Sparkles size={17} /><span>Control room</span><span className="nav-count">5</span></button>
          <button className="nav-item"><ClipboardCheck size={17} /><span>Approval queue</span><span className="nav-count nav-count-alert">2</span></button>
          <button className="nav-item"><ShieldCheck size={17} /><span>Guardrail log</span></button>
          <button className="nav-item"><WalletCards size={17} /><span>Customer ledger</span></button>
        </nav>

        <div className="sidebar-section-label">Coverage</div>
        <div className="coverage-list">
          <div><span className="coverage-dot coverage-dot-teal" />Multilingual intake<span>4</span></div>
          <div><span className="coverage-dot coverage-dot-blue" />Input formats<span>4</span></div>
          <div><span className="coverage-dot coverage-dot-saffron" />Human gates<span>2</span></div>
        </div>

        <div className="sidebar-bottom">
          <div className="sie-card"><div className="sie-card-head"><span className="live-dot" /> SIE boundary</div><p>Specialist models are swappable. Demo fallback is deterministic and labeled.</p><div className="sie-trace"><span>transcribe</span><span>extract</span><span>guard</span></div></div>
          <div className="user-row"><div className="user-avatar"><UserRound size={15} /></div><div><strong>Operator mode</strong><span>Demo reviewer</span></div><div className="online-dot" /></div>
        </div>
      </aside>

      <main className="main-canvas">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={13} /><strong>Control room</strong></div>
          <div className="topbar-actions"><div className="status-notice"><span className="live-dot" />{notice}</div><button className="icon-button" title="Filter"><Filter size={17} /></button><button className="avatar-button">AR</button></div>
        </header>

        <section className="hero-row">
          <div><div className="eyebrow"><span className="eyebrow-line" /> THURSDAY · 03 DEC 2026</div><h1>The last-mile transaction desk<br /><em>for imperfect inputs.</em></h1><p className="hero-copy">Messy messages in. Evidence-backed transactions out.<br />No retyping. No silent guesses.</p></div>
          <div className="hero-actions"><button className={`run-button ${running ? "run-button-running" : ""}`} onClick={runAgent} disabled={running}>{running ? <CircleDashed className="spin" size={17} /> : <Play size={16} fill="currentColor" />}{running ? "Processing cases" : "Run agent"}</button><div className="hero-caption"><span className="pulse-mark" /> Five synthetic cases ready for review</div></div>
        </section>

        <section className="metrics-row">
          <div className="metric-card"><div className="metric-label">Transactions today <span className="metric-spark">↗ 18%</span></div><div className="metric-value">05</div><div className="metric-foot">Across <strong>4 input formats</strong></div></div>
          <div className="metric-card"><div className="metric-label">Ready to move <span className="metric-spark">of 5</span></div><div className="metric-value">{readyCount}<span className="metric-denom">/5</span></div><div className="metric-foot"><strong>2</strong> need human approval</div></div>
          <div className="metric-card"><div className="metric-label">Languages understood <span className="metric-spark">live</span></div><div className="metric-value">04</div><div className="metric-foot">hi · mr · Hinglish · en</div></div>
          <div className="metric-card metric-card-highlight"><div className="metric-label">Guesses made <span className="metric-spark metric-spark-good">↓ 100%</span></div><div className="metric-value">00</div><div className="metric-foot"><strong>1</strong> case asked instead</div></div>
        </section>

        <section className="workbench">
          <div className="queue-panel">
            <div className="panel-heading"><div><span className="section-kicker">INBOX</span><h2>Incoming work</h2></div><button className="queue-filter" onClick={() => setFilter(filter === "all" ? "approved" : "all")}>{filter === "all" ? "All" : "Ready"}<ChevronRight size={14} /></button></div>
            <div className="queue-summary"><span><span className="queue-summary-dot" />{visibleCases.length} of 5 cases</span><span>Sorted by arrival</span></div>
            <div className="case-list">
              {visibleCases.map((entry) => <CaseCard key={entry.id} item={entry} selected={entry.id === selectedId} onSelect={() => { setSelectedId(entry.id); setShowJson(false); }} approved={Boolean(approved[entry.id])} />)}
            </div>
            {visibleCases.length === 0 && <div className="empty-filter">No cases in this view.</div>}
            <div className="queue-foot"><span className="tiny-lock"><LockKeyhole size={12} /> No external APIs called</span><span>synthetic mode</span></div>
          </div>

          <div className="detail-panel">
            <div className="detail-heading"><div><div className="detail-id">TRANSACTION <span>{item.id}</span></div><h2>{item.customer}<span className="verified-mark"><BadgeCheck size={17} /></span></h2><div className="detail-meta"><span><SourceIcon format={item.inputFormat} size={14} /> {item.inputLabel}</span><span>·</span><span>{item.language} reply</span><span>·</span><span>Received {item.receivedAt}</span></div></div><div className={`big-status ${decisionMeta[item.decision].className}`}>{(() => { const Icon = decisionMeta[item.decision].icon; return <Icon size={16} />; })()} {selectedApproved ? "Approved" : item.decisionTitle}</div></div>
            <WorkflowRail item={item} approved={selectedApproved} />

            <div className="evidence-grid">
              <div className="evidence-card source-card"><div className="card-title-row"><div><span className="section-kicker">01 · SOURCE EVIDENCE</span><h3>What came in</h3></div><span className="source-file"><SourceIcon format={item.inputFormat} size={13} /> {item.sourceName}</span></div><div className={`source-preview source-${item.inputFormat}`}>{item.inputFormat === "voice" && <div className="audio-wave"><Volume2 size={20} /><span /><span /><span /><span /><span /><span /><span /><b>0:18</b></div>}{item.inputFormat !== "voice" && <div className="source-lines">{item.sourcePreview.split("\n").map((line) => <div key={line}>{line || " "}</div>)}</div>}{item.inputFormat === "photo" && <div className="photo-corner">OCR<br /><strong>JPG</strong></div>}{item.inputFormat === "pdf" && <div className="pdf-stamp">PDF<br /><strong>2 PAGES</strong></div>}</div><div className="source-foot"><span>Captured {item.orderDate}</span><span className="evidence-ref">evidence://{item.id}/source</span></div></div>

              <div className="evidence-card extraction-card"><div className="card-title-row"><div><span className="section-kicker">02 · STRUCTURED EXTRACTION</span><h3>What the agent understood</h3></div><span className="confidence-badge"><ShieldCheck size={13} /> {Math.round(item.confidence * 100)}% confidence</span></div><div className="field-grid"><div><span>Customer</span><strong>{item.extracted.customerName}</strong></div><div><span>Phone</span><strong>{item.extracted.phone}</strong></div><div><span>Order date</span><strong>{item.orderDate}</strong></div><div><span>Requested by</span><strong>{item.extracted.requestedDate}</strong></div><div><span>Reference</span><strong>{item.extracted.reference}</strong></div><div><span>Currency</span><strong>{item.extracted.currency}</strong></div></div><div className="items-table"><div className="table-head"><span>Reference → catalogue</span><span>Qty</span><span>Amount</span></div>{item.items.map((line) => <div className="item-row" key={line.rawReference}><div className="item-name"><strong>{line.name}</strong><span>“{line.rawReference}” <b className={`match-pill match-${line.match.status}`}>{Math.round(line.match.confidence * 100)}% {line.match.status === "uncertain" ? "uncertain" : "match"}</b></span></div><span className="item-qty">{line.requestedQty ?? "?"} <small>{line.unit}</small></span><strong>{formatMoney(line.amount)}</strong></div>)}</div><div className="total-row"><span>{item.decision === "partial" ? "Fulfillable total" : "Order total"}</span><strong>{formatMoney(item.items.reduce((sum, line) => sum + line.amount, 0))}</strong></div></div>
            </div>

            <div className="decision-grid">
              <div className="decision-card"><div className="card-title-row"><div><span className="section-kicker">03 · RULES + HISTORY</span><h3>Why this decision</h3></div><span className="policy-label"><WalletCards size={13} /> Policy engine</span></div><div className="rule-list">{item.rules.map((rule) => <RuleRow key={rule.label} rule={rule} />)}</div><div className={`decision-callout ${decisionMeta[item.decision].className}`}><div className="callout-icon">{(() => { const Icon = decisionMeta[item.decision].icon; return <Icon size={17} />; })()}</div><div><strong>{item.decisionTitle}</strong><p>{item.decisionReason}</p></div></div></div>

              <div className="decision-card reply-card"><div className="card-title-row"><div><span className="section-kicker">04 · OUTBOUND MESSAGE</span><h3>What the customer sees</h3></div><span className={`guard-label guard-${item.guard.status}`}><ShieldCheck size={13} /> Guard {item.guard.status === "passed" ? "passed" : "review"}</span></div><div className="reply-language"><span>{item.language}</span><span>Localized by SIE adapter</span></div><div className="reply-bubble">{item.reply}</div><div className="reply-english"><span>Plain-English proof</span>{item.replyEnglish}</div><div className="guard-checks">{item.guard.checks.map((check) => <span key={check}><Check size={12} /> {check}</span>)}</div></div>
            </div>

            <div className="proof-footer"><div className="timeline-card"><div className="card-title-row"><div><span className="section-kicker">05 · AUDIT TRAIL</span><h3>Proof, not promises</h3></div><span className="proof-live"><span className="live-dot" /> immutable demo log</span></div><div className="timeline">{item.timeline.map((event) => <div className="timeline-event" key={`${event.time}-${event.label}`}><span className={`timeline-dot dot-${event.tone}`} /><div className="timeline-time">{event.time}</div><div><strong>{event.label}</strong><span>{event.detail}</span></div></div>)}</div></div><div className="json-card"><div className="json-head"><div><span className="section-kicker">STRUCTURED OUTPUT</span><h3>Transaction JSON</h3></div><button onClick={() => setShowJson((value) => !value)}>{showJson ? "Hide" : "View"} <ArrowRight size={14} /></button></div>{showJson ? <pre>{JSON.stringify({ ...item.json, approval: selectedApproved ? { status: "approved", actor: "AR", at: "19:12:06" } : { status: "pending_human" } }, null, 2)}</pre> : <div className="json-preview"><span>{`{ "transaction_id": "${item.id}",`}</span><span>{`  "decision": "${item.json.decision}",`}</span><span>{`  "guard": "${item.json.guard}"`}</span><span>{`  … }`}</span></div>}</div></div>

            <div className="action-bar"><div><div className="action-label"><span className="action-dot" /> Human-in-the-loop gate</div><p>{selectedApproved ? "This case is approved and its commit event is recorded in the demo log." : item.decision === "hold" ? "Policy prevents reservation. Finance must clear the account." : item.decision === "clarify" ? "The buyer must resolve the ambiguous field before a total can be computed." : "Money or stock will not be committed without an operator approval."}</p></div><button className={`primary-action ${!canApprove || approving ? "primary-action-disabled" : ""}`} onClick={approveSelected} disabled={!canApprove || approving}>{approving ? <CircleDashed className="spin" size={17} /> : selectedApproved ? <CheckCircle2 size={17} /> : item.decision === "partial" ? <PackageCheck size={17} /> : <LockKeyhole size={17} />}{approving ? "Recording approval" : actionLabel}</button></div>
          </div>
        </section>

        <footer className="page-footer"><span><span className="brand-footer-mark" /> VyaparFlow · Track 1 / Agentic Businesses in India</span><span>Built for Infer-a-Thon · <a href="https://console.superlinked.com" target="_blank" rel="noreferrer">SIE Serverless</a> ready <ArrowRight size={12} /></span></footer>
      </main>
    </div>
  );
}
