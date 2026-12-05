/**
 * Investigative question ideas, not active campaigns or verified filing plans.
 * These themes draw on the reporting focus of Canadian Dimension and The Maple.
 * Official links establish public context only; they do not confirm that a
 * particular record exists, is releasable, or has been requested.
 */
export type IdeaTheme =
  | "War & foreign policy"
  | "Policing & dissent"
  | "Climate & extraction"
  | "Public money & housing"
  | "Labour & work";

export type EditorialIdea = {
  id: string;
  title: string;
  summary: string;
  institution: string;
  geography: string;
  theme: IdeaTheme;
  records: string;
  output: string;
  sourceUrl: string;
  sourceLabel: string;
};

export const editorialIdeas: readonly EditorialIdea[] = [
  {
    id: "arms-through-us",
    title: "The American back door in Canada's arms trade with Israel",
    summary: "What has Ottawa assessed about Canadian-made military components that reach Israel through the United States?",
    institution: "Global Affairs Canada · Export Controls",
    geography: "Canada / United States / Israel",
    theme: "War & foreign policy",
    records: "Internal assessments of indirect transfers, end-use monitoring guidance and decision summaries for a defined 2024–26 period.",
    output: "A sourced account of what the government examined, what it could verify and where the records leave gaps.",
    sourceUrl: "https://www.international.gc.ca/controls-controles/military-militaires/index.aspx?lang=eng",
    sourceLabel: "Global Affairs Canada export controls",
  },
  {
    id: "israeli-arms-procurement",
    title: "What Ottawa bought from Israeli arms firms",
    summary: "Trace public procurement decisions involving Israeli-owned military suppliers without presuming what the evaluations found.",
    institution: "Public Services and Procurement Canada · Department of National Defence",
    geography: "Canada",
    theme: "War & foreign policy",
    records: "Tender evaluations, contract amendments and risk reviews for selected 2024–26 defence purchases from Israeli-owned suppliers.",
    output: "A contract-by-contract ledger of public spending, stated purposes and any released review findings.",
    sourceUrl: "https://canadabuys.canada.ca/en/contract-history-letter-faq",
    sourceLabel: "CanadaBuys contract history guide",
  },
  {
    id: "palestine-protest-policing-cost",
    title: "The bill for policing Palestine solidarity",
    summary: "What public resources were assigned to major protest operations, and which agencies coordinated them?",
    institution: "Toronto Police Service · Ontario Provincial Police · RCMP",
    geography: "Toronto, Ontario",
    theme: "Policing & dissent",
    records: "Operation-level staffing totals, cost summaries and interagency coordination records for selected demonstrations, excluding individual protester files.",
    output: "A dated account of deployment scale and public cost, with disclosure limits clearly marked.",
    sourceUrl: "https://www.tps.ca/media/procedures/1ed5f7a4-4465-41c9-ad49-e9368efcbdc4.pdf",
    sourceLabel: "Toronto Police protest procedure",
  },
  {
    id: "protester-data-retention",
    title: "What happens to protesters' data?",
    summary: "Examine the rules for keeping and sharing information gathered at demonstrations.",
    institution: "Toronto Police Service",
    geography: "Toronto, Ontario",
    theme: "Policing & dissent",
    records: "Retention schedules, information-sharing policies and privacy impact assessments for demonstration-related records; no named attendee files.",
    output: "A plain-language map of collection, retention and sharing rules, including unanswered questions.",
    sourceUrl: "https://www.tps.ca/organizational-chart/information-technology-command/information-management/information-protection-access/",
    sourceLabel: "Toronto Police information protection",
  },
  {
    id: "campus-protest-rules",
    title: "Who wrote the campus protest rulebook?",
    summary: "Follow how a public university revised its protest guidance and whose views entered the process.",
    institution: "University of Toronto",
    geography: "Toronto, Ontario",
    theme: "Policing & dissent",
    records: "Draft protest guidance, decision briefings and communications with public authorities about the 2024–26 policy changes; no student case files.",
    output: "A versioned timeline of policy changes and documented input into them.",
    sourceUrl: "https://www.viceprovoststudents.utoronto.ca/student-policies-guidelines/user-guide-on-u-of-t-policies-on-protests/",
    sourceLabel: "University of Toronto protest guide",
  },
  {
    id: "gaza-aid-obstacles",
    title: "What Ottawa knew about obstacles to Gaza aid",
    summary: "What did Canadian-funded aid partners report about delivery delays and access restrictions?",
    institution: "Global Affairs Canada · International Assistance",
    geography: "Canada / Gaza",
    theme: "War & foreign policy",
    records: "Redacted partner updates, situation summaries and funding reallocation decisions for selected Canadian-funded Gaza projects.",
    output: "A project timeline distinguishing funding commitments, reported delivery barriers and unknown outcomes.",
    sourceUrl: "https://w05.international.gc.ca/projectbrowser-banqueprojets/filter-filtre?cc=PS",
    sourceLabel: "Global Affairs Canada project browser",
  },
  {
    id: "pipeline-public-risk",
    title: "Who carries the risk on a new oil pipeline?",
    summary: "Examine the proposed division of costs and risk between the public and industry.",
    institution: "Natural Resources Canada · Department of Finance Canada",
    geography: "Canada / Alberta / British Columbia",
    theme: "Climate & extraction",
    records: "Federal financial models, proposed guarantees and cost-sharing terms for the proposed west coast pipeline, if held.",
    output: "A public-versus-private risk ledger showing assumptions, contingencies and redactions.",
    sourceUrl: "https://www.canada.ca/en/privy-council/major-projects-office/projects/other/referred/pathways-plus/memorandum-understanding.html",
    sourceLabel: "Canada–Alberta–industry memorandum",
  },
  {
    id: "major-projects-fast-track",
    title: "Fast-track for whom?",
    summary: "Whose requests and concerns shaped decisions to accelerate selected resource projects?",
    institution: "Major Projects Office · Privy Council Office",
    geography: "Canada",
    theme: "Climate & extraction",
    records: "Briefing summaries, meeting logs and public-facing consultation records for a defined set of projects considered under the Building Canada Act.",
    output: "A decision timeline comparing proponent requests, consultation milestones and stated public-interest reasons.",
    sourceUrl: "https://www.canada.ca/en/one-canadian-economy/services/simplifying-canada-process/cabinet.html",
    sourceLabel: "Cabinet directive on major projects",
  },
  {
    id: "housing-expiring-funds",
    title: "The housing money that disappears when old programs end",
    summary: "Compare new housing announcements with programs winding down and the homes each was expected to support.",
    institution: "Housing, Infrastructure and Communities Canada · Department of Finance Canada",
    geography: "Canada",
    theme: "Public money & housing",
    records: "Year-by-year spending forecasts, program sunset plans and projected non-market housing outputs for the 2026 budget period.",
    output: "A comparable funding timeline separating new money, renewals and expiring commitments.",
    sourceUrl: "https://budget.canada.ca/2026/report-rapport/chap3-en.html",
    sourceLabel: "Federal Budget 2026 housing chapter",
  },
  {
    id: "affordable-to-whom",
    title: "Affordable for whom, and for how long?",
    summary: "Test what publicly backed housing agreements actually require of rents over time.",
    institution: "Canada Mortgage and Housing Corporation",
    geography: "Canada",
    theme: "Public money & housing",
    records: "Affordability covenant summaries, signed funding terms and compliance reports for selected Affordable Housing Fund projects.",
    output: "A project table of rent limits, duration, public support and recorded compliance.",
    sourceUrl: "https://www.cmhc-schl.gc.ca/professionals/project-funding-and-mortgage-financing/funding-programs/all-funding-programs/affordable-housing-fund",
    sourceLabel: "CMHC Affordable Housing Fund",
  },
  {
    id: "labour-law-remedies",
    title: "What does breaking labour law cost an employer?",
    summary: "Follow the remedies and delays after findings of unfair labour practices during organizing.",
    institution: "British Columbia Labour Relations Board",
    geography: "British Columbia",
    theme: "Labour & work",
    records: "Existing case-management summaries or aggregate reports on employer unfair-labour-practice findings, remedy types and time to resolution.",
    output: "A case-level or aggregate account of remedies, delays and repeat findings, depending on available records.",
    sourceUrl: "https://www.lrb.bc.ca/unfair-labour-practices",
    sourceLabel: "B.C. Labour Relations Board guidance",
  },
  {
    id: "warehouse-quotas-safety",
    title: "Are warehouse quotas a workplace safety issue?",
    summary: "Look at how inspectors treated workload pace and injury concerns in large distribution warehouses.",
    institution: "WorkSafeBC",
    geography: "British Columbia",
    theme: "Labour & work",
    records: "Redacted inspection reports, complaints and corrective orders relating to pace targets at selected large warehouses.",
    output: "A timeline of concerns, inspections and documented responses without worker-identifying information.",
    sourceUrl: "https://www.worksafebc.com/en/about-us/what-we-do/worksafebc-planned-inspectional-initiatives/inspections",
    sourceLabel: "WorkSafeBC inspection process",
  },
];
