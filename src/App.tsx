import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { demoNursingAgencyFilingPlan } from "./data/demo-filing-plan";
import { editorialIdeas, type EditorialIdea, type IdeaTheme } from "./data/editorial-ideas";
import { OperatorDashboard, OperatorGate } from "./operator";
import { PublicTimeline } from "./public/PublicTimeline";
import { fetchPublicCampaigns, type PublicCampaign } from "./public/api";
import { MockupGallery } from "./mockups/MockupGallery";

type Campaign = {
  id: string;
  eyebrow: string;
  title: string;
  summary: string;
  institutions: number;
  accent: string;
  status: "pilot" | "concept";
  stage: string;
  source: "database" | "preview";
  recordsRange: string;
  dataStatus?: string;
  lead: string;
  output: string;
  idea?: EditorialIdea;
};

const previewCampaigns: Campaign[] = [
  {
    id: "agency-nursing-2022-26-pilot",
    eyebrow: "Pilot preview · Ontario",
    title: "What did hospitals spend on private nursing agencies?",
    summary:
      "Build a hospital-by-hospital dataset of agency staffing costs, vendors, and hours for 2022–26.",
    institutions: demoNursingAgencyFilingPlan.totals.requestCount,
    accent: "coral",
    status: "pilot",
    stage: "Research preview",
    source: "preview",
    recordsRange: "2022–26",
    lead: "Common Record pilot",
    output: "A normalized CSV, request archive, methodology, and plain-language findings note.",
  },
];

const ideaThemes: IdeaTheme[] = ["War & foreign policy", "Policing & dissent", "Climate & extraction", "Public money & housing", "Labour & work"];
const featuredIdeaOrder = ["arms-through-us", "palestine-protest-policing-cost", "pipeline-public-risk", "housing-expiring-funds", "warehouse-quotas-safety"];

function fromEditorialIdea(idea: EditorialIdea): Campaign {
  return {
    id: idea.id,
    eyebrow: `${idea.theme} · ${idea.geography}`,
    title: idea.title,
    summary: idea.summary,
    institutions: 0,
    accent: "blue",
    status: "concept",
    stage: "Question idea",
    source: "preview",
    recordsRange: "Scope pending",
    lead: idea.institution,
    output: idea.output,
    idea,
  };
}

const ideaCampaigns = [...editorialIdeas]
  .sort((a, b) => (featuredIdeaOrder.indexOf(a.id) < 0 ? 99 : featuredIdeaOrder.indexOf(a.id)) -
    (featuredIdeaOrder.indexOf(b.id) < 0 ? 99 : featuredIdeaOrder.indexOf(b.id)))
  .map(fromEditorialIdea);

const money = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  maximumFractionDigits: 0,
});
const pledgeMoney = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" });
const pledgeAmounts = [
  { cents: 1, label: "1¢" },
  { cents: 10, label: "10¢" },
  { cents: 50, label: "50¢" },
  { cents: 100, label: "$1" },
  { cents: 500, label: "$5" },
] as const;

function ArrowIcon() {
  return <span aria-hidden="true">↗</span>;
}

function fromPublicCampaign(record: PublicCampaign): Campaign {
  return {
    id: record.slug,
    eyebrow: `${record.status.replaceAll("-", " ")} · ${record.places.map((place) => place.name).join(", ") || "Canada"}`,
    title: record.title,
    summary: record.question,
    institutions: record.institutionCount,
    accent: "coral",
    status: "pilot",
    stage: record.status.replaceAll("-", " "),
    source: "database",
    recordsRange: `${record.recordsStart.slice(0, 4)}–${record.recordsEnd.slice(2, 4)}`,
    dataStatus: record.dataStatus,
    lead: "Common Record pilot",
    output: record.outputDescription,
  };
}

function CampaignCard({ campaign, onOpen, onPledge }: { campaign: Campaign; onOpen: () => void; onPledge: () => void }) {
  return (
    <article className={`campaign-card ${campaign.accent}`}>
      <div className="card-topline">
        <span>{campaign.eyebrow}</span>
        <span className={`status ${campaign.status}`}>{campaign.stage}</span>
      </div>
      <h3>{campaign.title}</h3>
      <p>{campaign.summary}</p>
      <div className="card-foot">
        <button className="card-pledge" type="button" onClick={onPledge} aria-label={`Preview a pledge for ${campaign.title}`}>Preview pledge</button>
        <button type="button" onClick={onOpen} aria-label={`View ${campaign.title}`}>
          <ArrowIcon />
        </button>
      </div>
    </article>
  );
}

function App() {
  const [databaseCampaigns, setDatabaseCampaigns] = useState<PublicCampaign[] | null>(null);
  const [discoveryState, setDiscoveryState] = useState<"loading" | "database" | "empty" | "preview" | "unavailable">("loading");
  const [showProposal, setShowProposal] = useState(false);
  const [pledgeCampaignId, setPledgeCampaignId] = useState<string | null>(null);
  const [showFilingPlan, setShowFilingPlan] = useState(false);
  const [amountCents, setAmountCents] = useState(50);
  const [customCents, setCustomCents] = useState("");
  const [toast, setToast] = useState("");
  const [route, setRoute] = useState(() => window.location.hash);
  const [ideaTheme, setIdeaTheme] = useState<IdeaTheme | "All">("All");
  const [showAllIdeas, setShowAllIdeas] = useState(false);
  const isLiveHost = ["commonrecord.ca", "www.commonrecord.ca", "common-record.common-record.workers.dev"].includes(window.location.hostname);

  useEffect(() => {
    const onHashChange = () => setRoute(window.location.hash);
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchPublicCampaigns().then((records) => {
      if (cancelled) return;
      setDatabaseCampaigns(records);
      setDiscoveryState(records ? records.length ? "database" : "empty" : isLiveHost ? "unavailable" : "preview");
    });
    return () => { cancelled = true; };
  }, [isLiveHost]);

  const campaigns = useMemo(
    () => databaseCampaigns?.length
      ? [...databaseCampaigns.map(fromPublicCampaign), ...ideaCampaigns]
      : [...previewCampaigns, ...ideaCampaigns],
    [databaseCampaigns],
  );
  const matchingIdeas = ideaCampaigns.filter((campaign) => ideaTheme === "All" || campaign.idea?.theme === ideaTheme);
  const visibleIdeas = ideaTheme === "All" && !showAllIdeas ? matchingIdeas.slice(0, 5) : matchingIdeas;
  const visibleCampaigns = [...campaigns.filter((campaign) => campaign.status === "pilot"), ...visibleIdeas];
  const selectedId = route.startsWith("#/campaign/") ? route.slice("#/campaign/".length) : null;
  const selected = campaigns.find((campaign) => campaign.id === selectedId) ?? null;
  const active = selected ?? campaigns[0];
  const showContribution = pledgeCampaignId !== null;
  const pledgeCampaign = campaigns.find((campaign) => campaign.id === pledgeCampaignId) ?? campaigns[0];
  const validPledge = Number.isSafeInteger(amountCents) && amountCents >= 1 && amountCents <= 100000;
  const activeDialog = showFilingPlan ? "filing" : showContribution ? "contribution" : showProposal ? "proposal" : selected ? "campaign" : null;
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!activeDialog) {
      if (returnFocus.current?.isConnected) returnFocus.current.focus();
      returnFocus.current = null;
      return;
    }
    if (!returnFocus.current && document.activeElement instanceof HTMLElement) {
      returnFocus.current = document.activeElement;
    }
    const dialog = document.querySelector<HTMLElement>(`[data-dialog="${activeDialog}"]`);
    if (!dialog) return;
    dialog.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (activeDialog === "filing") setShowFilingPlan(false);
        else if (activeDialog === "contribution") closePledge();
        else if (activeDialog === "proposal") setShowProposal(false);
        else closeCampaign();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((element) => !element.closest("[hidden], [inert]"));
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [activeDialog]);

  useEffect(() => {
    document.title = selected ? `${selected.title} | Common Record` : "Common Record";
  }, [selected]);

  function openCampaign(campaign: Campaign) {
    window.location.hash = `#/campaign/${campaign.id}`;
  }

  function closeCampaign() {
    window.location.hash = "#campaigns";
  }

  function openPledge(campaign: Campaign) {
    setPledgeCampaignId(campaign.id);
    setAmountCents(50);
    setCustomCents("");
  }

  function closePledge() {
    setPledgeCampaignId(null);
  }

  function updateCustomCents(value: string) {
    setCustomCents(value);
    const cents = Number(value);
    setAmountCents(/^\d+$/.test(value) && Number.isSafeInteger(cents) ? cents : 0);
  }

  async function copyCampaignLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      notify("Campaign link copied.");
    } catch {
      notify("Copy this campaign URL from your address bar.");
    }
  }

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  }

  function submitProposal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setShowProposal(false);
    notify("Proposal preview complete. Nothing was submitted or saved.");
  }

  const view = new URLSearchParams(window.location.search).get("view");

  if (view === "mockups") {
    return <MockupGallery />;
  }

  if (route === "#/operator") {
    return (
      <div className="operator-view">
        <OperatorGate>
          <OperatorDashboard />
        </OperatorGate>
      </div>
    );
  }

  return (
    <div className="app-shell civic-site">
      <header className="site-header civic-header" inert={Boolean(activeDialog)}>
        <a className="brand" href="#top" aria-label="Common Record home">
          <span>Common Record</span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#campaigns">Questions</a>
          <a href="#funding">Pledges</a>
          <button className="text-button" type="button" onClick={() => setShowProposal(true)}>
            Propose a question ↗
          </button>
          <button className="header-pledge" type="button" onClick={() => openPledge(campaigns[0])} aria-label="Preview a 50 cent pledge; no payment taken">
            <span><strong>Pledge 50¢</strong><small>Preview only · no payment</small></span>
            <ArrowIcon />
          </button>
        </nav>
      </header>

      <main id="top" inert={Boolean(activeDialog)}>
        <section className="civic-cover" aria-labelledby="cover-title">
          <div className="civic-cover-lead">
            <p className="civic-label">Issue 01 / Access to information</p>
            <h1 id="cover-title">Who has<br />the records<br />we need?</h1>
            <p>Common Record turns shared questions into public evidence. Even a 50¢ pledge could help a question move forward—if enough people join.</p>
            <button className="cover-pledge" type="button" onClick={() => openPledge(campaigns[0])}>Preview a pledge from 1¢ <ArrowIcon /></button>
          </div>
          <div className="civic-cover-feature">
            <p className="civic-label">{campaigns[0].source === "database" ? "The first campaign / Ontario" : "A pilot preview / Ontario"}</p>
            <h2>{campaigns[0].title}</h2>
            <p>{campaigns[0].summary}</p>
            <div className="cover-actions">
              <button type="button" onClick={() => openCampaign(campaigns[0])}>Read the campaign <ArrowIcon /></button>
              <button type="button" onClick={() => openPledge(campaigns[0])}>Back it with 50¢ <ArrowIcon /></button>
            </div>
          </div>
        </section>
        <section className="civic-cover-notes" aria-label="First campaign facts">
          <div><strong>{campaigns[0].institutions}</strong><span>planned requests</span></div>
          <div><strong>{campaigns[0].recordsRange}</strong><span>records period</span></div>
          <div><strong>CSV</strong><span>planned public output</span></div>
        </section>

        <section className="campaign-section" id="campaigns">
          <div className="section-heading">
            <div>
              <p className="civic-label">The record desk / {editorialIdeas.length} leads</p>
              <h2>Follow the money.<br />Open the record.</h2>
            </div>
            <p>One researched pilot and {editorialIdeas.length} investigations to test. Each is a question, not a finding or a filed request.</p>
          </div>
          <p className="civic-label" role="status">
            {discoveryState === "database" && `${databaseCampaigns?.length ?? 0} database campaign${databaseCampaigns?.length === 1 ? "" : "s"} · other ideas are previews`}
            {discoveryState === "empty" && "No public campaign is listed yet · showing editorial previews"}
            {discoveryState === "loading" && "Checking the public campaign record…"}
            {discoveryState === "preview" && "Preview data · campaign records are not live on this host"}
            {discoveryState === "unavailable" && "Live campaign data is unavailable · showing editorial previews"}
          </p>
          <div className="idea-filters" role="group" aria-label="Filter question ideas">
            <button type="button" className={ideaTheme === "All" ? "active" : ""} aria-pressed={ideaTheme === "All"} onClick={() => setIdeaTheme("All")}>All ideas</button>
            {ideaThemes.map((theme) => (
              <button type="button" key={theme} className={ideaTheme === theme ? "active" : ""} aria-pressed={ideaTheme === theme} onClick={() => setIdeaTheme(theme)}>{theme}</button>
            ))}
          </div>
          <div className="campaign-grid">
            {visibleCampaigns.map((campaign) => (
              <CampaignCard key={campaign.id} campaign={campaign} onOpen={() => openCampaign(campaign)} onPledge={() => openPledge(campaign)} />
            ))}
          </div>
          {ideaTheme === "All" && (
            <button className="ideas-more" type="button" onClick={() => setShowAllIdeas((value) => !value)}>
              {showAllIdeas ? "Show fewer ideas" : `Browse all ${editorialIdeas.length} ideas`} <ArrowIcon />
            </button>
          )}
        </section>

        <section className="funding-section" id="funding" aria-labelledby="funding-title">
          <div className="funding-intro">
            <p className="civic-label">A proposal for shared funding</p>
            <h2 id="funding-title">Pennies count.<br />Only if enough add up.</h2>
            <p>Pick a question and preview what you might pitch in: 1¢, 50¢ or more. Before real funding opens, each campaign would show its target, deadline and expected costs.</p>
            <button type="button" onClick={() => openPledge(campaigns[0])}>Preview a 50¢ pledge <ArrowIcon /></button>
          </div>
          <div className="funding-rules">
            <div><span>01 / Choose</span><strong>Your amount is yours to choose.</strong><p>Small pledges can show that a question matters. This preview does not save your choice or take card details.</p></div>
            <div><span>02 / Reach the goal</span><strong>Enough people need to join.</strong><p>The planned model is all or nothing: supporters would confirm a real payment only after the published target is reached.</p></div>
            <div><span>03 / If it falls short</span><strong>You owe nothing.</strong><p>If a future checkout ever collects funds before a goal is met, an unsuccessful campaign would return them in full.</p></div>
            <p className="funding-fineprint">A 1¢ card charge is not available. Tiny pledges would need to be grouped, with the exact charge shown for approval before any payment.</p>
          </div>
        </section>

        <section className="process-section" id="how-it-works">
          <div className="process-intro">
            <p className="civic-label">The method</p>
            <h2>Show the work.<br />Share the result.</h2>
            <p>Every step of a request should be understandable to the people it serves.</p>
          </div>
          <ol className="steps">
            <li><span>01</span><div><h3>Define the question</h3><p>Choose useful records and verify who holds them.</p></div></li>
            <li><span>02</span><div><h3>Show the target</h3><p>Publish the scope, deadline, likely costs and intended output before taking payments.</p></div></li>
            <li><span>03</span><div><h3>Fund it together</h3><p>Invite small pledges. If the target is missed, supporters do not pay.</p></div></li>
            <li><span>04</span><div><h3>Request the records</h3><p>After funding and human approval, file the requests and document the response.</p></div></li>
            <li><span>05</span><div><h3>Open the answer</h3><p>Share source files, gaps and comparable data.</p></div></li>
          </ol>
        </section>

        <section className="closing-section">
          <p className="civic-label">Have a stubborn public question?</p>
          <h2>Let's put it<br />on record.</h2>
          <p>Preview a small pledge or a new question. Neither is collected yet.</p>
          <div className="closing-actions">
            <button type="button" onClick={() => openPledge(campaigns[0])}>Preview a pledge <ArrowIcon /></button>
            <button type="button" onClick={() => setShowProposal(true)}>Propose a question <ArrowIcon /></button>
          </div>
        </section>
      </main>

      <footer inert={Boolean(activeDialog)}>
        <div className="brand">Common Record</div>
        <p>A working public-information project. Pledges are previews; no money is collected and no requests are filed through this site.</p>
        <span><a href="?view=mockups&concept=magazine">Design archive</a></span>
      </footer>

      {selected && (
        <div className="overlay" role="presentation" inert={showFilingPlan || showContribution} onMouseDown={closeCampaign}>
          <article className="detail-panel" role="dialog" aria-modal="true" aria-labelledby="campaign-title" tabIndex={-1} data-dialog="campaign" onMouseDown={(e) => e.stopPropagation()}>
            <button className="close" type="button" onClick={closeCampaign} aria-label="Close">×</button>
            <p className="kicker">{active.eyebrow}</p>
            <h2 id="campaign-title">{active.title}</h2>
            <p className="detail-summary">{active.summary}</p>
            <button className="text-button" type="button" onClick={() => void copyCampaignLink()}>Copy campaign link ↗</button>
            <div className="stat-grid">
              <div><strong>{active.status === "concept" ? "—" : active.institutions}</strong><span>{active.status === "concept" ? "institutions to confirm" : "planned institutions"}</span></div>
              <div><strong>{active.status === "concept" ? "—" : active.recordsRange}</strong><span>{active.status === "concept" ? "scope pending" : "records period"}</span></div>
              <div><strong>{active.status === "concept" ? "Concept" : "Pilot"}</strong><span>{active.stage}</span></div>
            </div>
            <p className="prototype-note">{active.source === "database" ? "Campaign details are from the public database." : "Editorial preview; these details are not a live campaign record."}{active.dataStatus === "demo-only" ? " The underlying request data is still demonstration material." : ""}</p>
            <div className="detail-block"><span>{active.idea ? "Potential record holder" : "Campaign lead"}</span><p>{active.lead}</p></div>
            {active.idea && <div className="detail-block"><span>Records to seek</span><p>{active.idea.records}</p></div>}
            <div className="detail-block"><span>{active.idea ? "Possible public output" : "What becomes public"}</span><p>{active.output}</p></div>
            {active.idea && <p className="prototype-note">The <a href={active.idea.sourceUrl} target="_blank" rel="noopener noreferrer">{active.idea.sourceLabel} ↗</a> establishes the program context. It does not confirm these records exist or are releasable.</p>}
            {active.id === "agency-nursing-2022-26-pilot" ? (
              <>
                <div className="filing-preview">
                  <div><span className="mini-label">Supervised automation</span><strong>{active.institutions} tailored requests ready to compile</strong></div>
                  <button type="button" onClick={() => setShowFilingPlan(true)}>Compile filing plan</button>
                </div>
                <PublicTimeline campaignId={demoNursingAgencyFilingPlan.campaign.id} />
              </>
            ) : (
              <div className="filing-preview muted">
                <div><span className="mini-label">Concept only</span><strong>This campaign has not been researched or prepared for filing.</strong></div>
              </div>
            )}
            <button className="button primary wide" type="button" onClick={() => openPledge(active)}>Preview a pledge from 1¢</button>
            <p className="prototype-note">No funding target is set for this question. No payment or pledge is collected.</p>
          </article>
        </div>
      )}

      {showProposal && (
        <div className="overlay" role="presentation" onMouseDown={() => setShowProposal(false)}>
          <form className="form-panel" role="dialog" aria-modal="true" aria-labelledby="proposal-title" tabIndex={-1} data-dialog="proposal" onSubmit={submitProposal} onMouseDown={(e) => e.stopPropagation()}>
            <button className="close" type="button" onClick={() => setShowProposal(false)} aria-label="Close">×</button>
            <p className="kicker">Propose a public question</p>
            <h2 id="proposal-title">What should we try to open?</h2>
            <label>Your question<textarea required placeholder="What do you want to know?" /></label>
            <label>Why it matters<textarea required placeholder="Who would use the answer, and how?" /></label>
            <label>Your email<input required type="email" placeholder="you@example.ca" /></label>
            <button className="button primary wide" type="submit">Preview proposal</button>
            <p className="prototype-note">Demo form—nothing is sent or saved.</p>
          </form>
        </div>
      )}

      {showContribution && (
        <div className="overlay nested" role="presentation" onMouseDown={closePledge}>
          <div className="contribution-panel" role="dialog" aria-modal="true" aria-labelledby="contribution-title" tabIndex={-1} data-dialog="contribution" onMouseDown={(e) => e.stopPropagation()}>
            <button className="close" type="button" onClick={closePledge} aria-label="Close">×</button>
            <p className="kicker">Pledge preview · no payment</p>
            <h2 id="contribution-title">What would you pitch in?</h2>
            <p className="pledge-subject">For: <strong>{pledgeCampaign.title}</strong></p>
            <p>Choose an amount now. If a future campaign reaches its stated target, you would be asked to confirm a real payment. If it falls short, you owe nothing.</p>
            <div className="amounts" role="group" aria-label="Choose a preview pledge amount">
              {pledgeAmounts.map(({ cents, label }) => <button
                className={customCents === "" && amountCents === cents ? "active" : ""}
                type="button"
                key={cents}
                aria-pressed={customCents === "" && amountCents === cents}
                onClick={() => { setCustomCents(""); setAmountCents(cents); }}
              >{label}</button>)}
            </div>
            <label className="custom-pledge">Or choose an amount in cents
              <input type="number" min="1" max="100000" step="1" inputMode="numeric" value={customCents} onChange={(event) => updateCustomCents(event.target.value)} placeholder="e.g. 75 for 75¢" />
            </label>
            <p className="pledge-total" role="status">{validPledge ? <>Preview pledge: <strong>{pledgeMoney.format(amountCents / 100)}</strong></> : "Enter an amount from 1¢ to $1,000."}</p>
            <button className="button primary wide" type="button" disabled={!validPledge} onClick={() => { closePledge(); notify("Preview complete. No pledge was saved and no payment was taken."); }}>Finish preview</button>
            <p className="prototype-note">No card details, charge or saved pledge. Tiny amounts such as 1¢ would need to be grouped before a future payment could be offered.</p>
          </div>
        </div>
      )}

      {showFilingPlan && (
        <div className="overlay nested" role="presentation" onMouseDown={() => setShowFilingPlan(false)}>
          <article className="filing-panel" role="dialog" aria-modal="true" aria-labelledby="filing-plan-title" tabIndex={-1} data-dialog="filing" onMouseDown={(e) => e.stopPropagation()}>
            <button className="close" type="button" onClick={() => setShowFilingPlan(false)} aria-label="Close">×</button>
            <p className="kicker">Supervised draft · no submissions</p>
            <h2 id="filing-plan-title">Filing plan compiled.</h2>
            <div className="plan-summary">
              <div><strong>{demoNursingAgencyFilingPlan.totals.requestCount}</strong><span>tailored drafts</span></div>
              <div><strong>{money.format(demoNursingAgencyFilingPlan.totals.estimatedApplicationFeesCents / 100)}</strong><span>estimated filing fees</span></div>
              <div><strong>5</strong><span>approval gates each</span></div>
            </div>
            <div className="plan-warning">
              <strong>Human review required</strong>
              <p>{demoNursingAgencyFilingPlan.warnings[0]}</p>
            </div>
            <div className="request-list">
              {demoNursingAgencyFilingPlan.requests.map((request, index) => (
                <details key={request.id}>
                  <summary>
                    <span className="request-number">{String(index + 1).padStart(2, "0")}</span>
                    <span><strong>{request.institutionName}</strong><small>{request.submission.kind.replace("-", " ")} · {money.format(request.estimatedApplicationFeeCents / 100)}</small></span>
                    <span className="draft-badge">Draft</span>
                  </summary>
                  <div className="request-detail">
                    <div><span>Subject</span><p>{request.subject}</p></div>
                    <div><span>Approval gates</span><ul>{request.approvalGates.map((gate) => <li key={gate.kind}>{gate.label}</li>)}</ul></div>
                    <div><span>Generated request preview</span><pre>{request.body}</pre></div>
                  </div>
                </details>
              ))}
            </div>
            <p className="prototype-note">This plan prepares drafts only. It cannot file requests, send messages, or make payments.</p>
          </article>
        </div>
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

export default App;
