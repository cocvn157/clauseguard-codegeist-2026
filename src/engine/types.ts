export type ClauseId =
  | 'liability_cap'
  | 'ip_indemnity'
  | 'ai_data_rights'
  | 'breach_sla'
  | 'venue_termination'
  | 'data_residency';

export type ClauseStance =
  | 'counterparty_redline'
  | 'approved_fallback'
  | 'corporate_standard';

export type ClauseSeverity = 'BLOCKER' | 'ESCALATE' | 'CLEARED';

export type ApproverRole =
  | 'GENERAL_COUNSEL'
  | 'VP_FINANCE'
  | 'SECURITY_COUNSEL';

export type ApprovalDecision =
  | 'approve_exception'
  | 'approve_signature'
  | 'reject_redline';

export type SignatureVerdict =
  | 'READY_FOR_SIGNATURE'
  | 'QUORUM_REQUIRED'
  | 'BLOCKED_REDLINE_POLICY';

export interface ClauseStanceMetrics {
  /** null means UNCAPPED liability */
  liabilityCapMultiple?: number | null;
  superCapMultiple?: number | null;
  ipIndemnityMutual?: boolean;
  aiTrainingAllowed?: boolean;
  unilateralPublicity?: boolean;
  breachNoticeHours?: number;
  governingVenue?: string;
  terminationForConvenienceDays?: number | null;
  euScc2021Included?: boolean;
  approvedDataResidency?: boolean;
}

export interface ClauseRedlineSpec {
  clauseId: ClauseId;
  sectionRef: string;
  title: string;
  playbookPageId: string;
  playbookTitle: string;
  playbookSection: string;
  stance: ClauseStance;
  corporateStandardText: string;
  counterpartyRedlineText: string;
  approvedFallbackText: string;
  diffDeletions: string[];
  diffInsertions: string[];
  fallbackGuidance: string;
  metricsByStance: Record<ClauseStance, ClauseStanceMetrics>;
}

export interface DealStakeholder {
  accountId: string;
  displayName: string;
  role: string;
  approverRole?: ApproverRole;
  teamUrn: string;
  userUrn: string;
}

export interface PrecedentDealLink {
  precedentId: string;
  jiraIssueKey: string;
  customerName: string;
  signedQuarter: string;
  acvUsd: number;
  clauseId: ClauseId;
  approvedStance: ClauseStance;
  outcomeSummary: string;
  approverName: string;
  approverRole: ApproverRole;
  confluencePlaybookPageId: string;
  dealUrn: string;
  issueUrn: string;
  playbookUrn: string;
  approverUrn: string;
}

export interface ContractDealRecord {
  contractId: string;
  jiraIssueKey: string;
  projectKey: string;
  counterpartyName: string;
  documentType: string;
  segment: string;
  acvUsd: number;
  termMonths: number;
  tcvUsd: number;
  targetCloseDate: string;
  contractUrn: string;
  requester: DealStakeholder;
  designatedCounsel: DealStakeholder[];
  clauses: ClauseRedlineSpec[];
  precedents: PrecedentDealLink[];
}

export interface ClauseEvaluationResult {
  clauseId: ClauseId;
  sectionRef: string;
  title: string;
  stance: ClauseStance;
  severity: ClauseSeverity;
  riskPoints: number;
  exposureUsd: number | null;
  exposureLabel: string;
  policyTrigger: string;
  remediationAction: string;
  requiredRoles: ApproverRole[];
  playbookPageId: string;
  playbookSection: string;
  activeText: string;
  activeMetrics: ClauseStanceMetrics;
}

export interface SignatureReceiptEntry {
  seq: number;
  receiptId: string;
  contractId: string;
  jiraIssueKey: string;
  timestamp: string;
  decision: ApprovalDecision;
  approverId: string;
  approverName: string;
  approverRole: ApproverRole;
  rationale: string;
  stanceSnapshot: Record<ClauseId, ClauseStance>;
  dealRiskScoreAtSignoff: number;
  previousHash: string;
  receiptHash: string;
}

export interface LedgerVerificationResult {
  valid: boolean;
  entriesChecked: number;
  brokenAtSeq: number | null;
  reason: string;
  headHash: string;
}

export interface QuorumStatus {
  requiredRoles: ApproverRole[];
  satisfiedRoles: ApproverRole[];
  missingRoles: ApproverRole[];
  quorumSatisfied: boolean;
  activeSignoffs: SignatureReceiptEntry[];
  rejectedBy: SignatureReceiptEntry | null;
}

export interface ContractEvaluation {
  contractId: string;
  jiraIssueKey: string;
  counterpartyName: string;
  acvUsd: number;
  tcvUsd: number;
  dealRiskScore: number;
  /** null denotes uncapped liability exposure */
  aggregateExposureUsd: number | null;
  effectiveCapMultiple: number | null;
  exposureSummary: string;
  blockerCount: number;
  escalationCount: number;
  clearedCount: number;
  clauseResults: ClauseEvaluationResult[];
  quorum: QuorumStatus;
  ledgerValid: boolean;
  verdict: SignatureVerdict;
  verdictSummary: string;
}

export interface PrecedentGraphNode {
  id: string;
  urn: string;
  kind: 'CONTRACT' | 'JIRA_PRECEDENT' | 'CONFLUENCE_PLAYBOOK' | 'COUNSEL_APPROVER';
  label: string;
  sublabel: string;
  clauseId?: ClauseId;
  tier?: 'PRIMARY' | 'PRECEDENT' | 'PLAYBOOK' | 'COUNSEL';
}

export interface PrecedentGraphEdge {
  from: string;
  to: string;
  relation: 'PRECEDENT_MATCH' | 'GOVERNED_BY' | 'APPROVED_BY' | 'ESCALATES_TO';
  label: string;
}

export interface PrecedentGraphResult {
  contractId: string;
  jiraIssueKey: string;
  clauseFilter: ClauseId | null;
  nodes: PrecedentGraphNode[];
  edges: PrecedentGraphEdge[];
  precedents: PrecedentDealLink[];
  summary: string;
}

export interface SignatureCertificate {
  certificateId: string;
  issuedAt: string;
  contractId: string;
  jiraIssueKey: string;
  counterpartyName: string;
  acvUsd: number;
  tcvUsd: number;
  verdict: SignatureVerdict;
  dealRiskScore: number;
  exposureSummary: string;
  quorumRolesSatisfied: ApproverRole[];
  ledgerHeadHash: string;
  ledgerEntries: number;
  ledgerVerified: boolean;
  clauseSummary: Array<{
    sectionRef: string;
    clauseId: ClauseId;
    title: string;
    stance: ClauseStance;
    severity: ClauseSeverity;
  }>;
  certificateDigest: string;
}

export interface McpToolDescriptor {
  name: string;
  forgeActionKey: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, { type: string; description: string }>;
    required: string[];
  };
}

export interface McpJsonRpcRequest {
  jsonrpc: '2.0';
  id: string | number;
  method: 'initialize' | 'tools/list' | 'tools/call';
  params?: Record<string, unknown>;
}

export interface McpJsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export interface WorkspaceState {
  mode: 'forge-live' | 'standalone-demo';
  activeContractId: string;
  activeIssueKey: string | null;
  activeProjectKey: string | null;
  contracts: ContractDealRecord[];
  evaluations: Record<string, ContractEvaluation>;
  precedentGraphs: Record<string, PrecedentGraphResult>;
  ledgers: Record<string, SignatureReceiptEntry[]>;
  verifications: Record<string, LedgerVerificationResult>;
}
