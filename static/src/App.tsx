import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  FileDiff,
  GitBranch,
  Lock,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  UserCheck
} from 'lucide-react';
import {
  buildPrecedentGraph,
  exportLegalBriefAdf,
  formatUsd,
  generateSignatureCertificate
} from '../../src/engine/clauseGuardEngine';
import { COUNSEL_DIRECTORY } from '../../src/engine/fixtures';
import type {
  ApprovalDecision,
  ApproverRole,
  ClauseId,
  ClauseStance,
  McpJsonRpcResponse,
  PrecedentGraphNode,
  WorkspaceState
} from '../../src/engine/types';
import {
  applyAllFallbacksBridge,
  createInitialStandaloneState,
  invokeMcpRpcBridge,
  loadInitialWorkspace,
  recordQuorumDecisionBridge,
  resetWorkspaceBridge,
  runTamperDrillLocal,
  updateClauseStanceBridge
} from './bridge';
import { PrecedentGraphSvg } from './PrecedentGraphSvg';

type DeskTab = 'redline' | 'precedents' | 'quorum' | 'mcp';

const ROLE_LABELS: Record<ApproverRole, string> = {
  GENERAL_COUNSEL: 'General Counsel',
  VP_FINANCE: 'VP Finance',
  SECURITY_COUNSEL: 'Security Counsel'
};

const ROLE_SHORT_LABELS: Record<ApproverRole, string> = {
  GENERAL_COUNSEL: 'GC',
  VP_FINANCE: 'VP Finance',
  SECURITY_COUNSEL: 'Security'
};

const STANCE_LABELS: Record<ClauseStance, string> = {
  counterparty_redline: 'Counterparty redline',
  approved_fallback: 'Approved fallback',
  corporate_standard: 'Corporate standard'
};

const VERDICT_META = {
  BLOCKED_REDLINE_POLICY: {
    label: 'Blocked by redline policy',
    tone: 'redline' as const
  },
  QUORUM_REQUIRED: {
    label: 'Quorum sign-off required',
    tone: 'amber' as const
  },
  READY_FOR_SIGNATURE: {
    label: 'Ready for signature',
    tone: 'forest' as const
  }
};

function highlightSegments(text: string, terms: string[], className: string): React.ReactNode {
  if (!terms.length) return text;
  let nodes: React.ReactNode[] = [text];
  terms.forEach((term, tIdx) => {
    if (!term.trim()) return;
    const nextNodes: React.ReactNode[] = [];
    nodes.forEach((node, nIdx) => {
      if (typeof node !== 'string') {
        nextNodes.push(node);
        return;
      }
      const lower = node.toLowerCase();
      const idx = lower.indexOf(term.toLowerCase());
      if (idx === -1) {
        nextNodes.push(node);
        return;
      }
      if (idx > 0) nextNodes.push(node.slice(0, idx));
      nextNodes.push(
        <span key={`${tIdx}-${nIdx}`} className={className}>
          {node.slice(idx, idx + term.length)}
        </span>
      );
      if (idx + term.length < node.length) {
        nextNodes.push(node.slice(idx + term.length));
      }
    });
    nodes = nextNodes;
  });
  return nodes;
}

export const App: React.FC = () => {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => createInitialStandaloneState());
  const [activeTab, setActiveTab] = useState<DeskTab>('redline');
  const [selectedClauseId, setSelectedClauseId] = useState<ClauseId>('liability_cap');
  const [precedentFilter, setPrecedentFilter] = useState<ClauseId | null>(null);
  const [selectedGraphNode, setSelectedGraphNode] = useState<PrecedentGraphNode | null>(null);

  // Quorum Sign-Off Desk form state
  const [approverKey, setApproverKey] = useState<string>('gc_claire');
  const [decision, setDecision] = useState<ApprovalDecision>('approve_exception');
  const [rationale, setRationale] = useState<string>(
    'Approved 2.0x/3.0x ACV super-cap and 36h post-confirmation SLA fallback aligned with LEGAL-488 Aurelia Genomics precedent.'
  );
  const [quorumMessage, setQuorumMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(
    null
  );
  const [tamperedBackup, setTamperedBackup] = useState<WorkspaceState | null>(null);

  // Certificate copy feedback
  const [copiedKind, setCopiedKind] = useState<'cert' | 'adf' | null>(null);

  // Rovo Agent + MCP JSON-RPC Inspector state
  const [mcpPayloadText, setMcpPayloadText] = useState<string>(() =>
    JSON.stringify(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'evaluate_contract_redlines',
          arguments: { contractOrIssueKey: 'LEGAL-614' }
        }
      },
      null,
      2
    )
  );
  const [mcpResponse, setMcpResponse] = useState<McpJsonRpcResponse | null>(null);
  const [mcpError, setMcpError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    loadInitialWorkspace().then((loaded) => {
      if (mounted) setWorkspace(loaded);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const activeContract = useMemo(
    () =>
      workspace.contracts.find((c) => c.contractId === workspace.activeContractId) ??
      workspace.contracts[0],
    [workspace]
  );

  const evaluation = workspace.evaluations[activeContract.contractId];
  const ledger = workspace.ledgers[activeContract.contractId] ?? [];
  const verification = workspace.verifications[activeContract.contractId];

  const selectedClauseSpec = useMemo(
    () =>
      activeContract.clauses.find((c) => c.clauseId === selectedClauseId) ??
      activeContract.clauses[0],
    [activeContract, selectedClauseId]
  );

  const selectedClauseEval = useMemo(
    () =>
      evaluation.clauseResults.find((c) => c.clauseId === selectedClauseSpec.clauseId) ??
      evaluation.clauseResults[0],
    [evaluation, selectedClauseSpec]
  );

  const filteredPrecedentGraph = useMemo(
    () => buildPrecedentGraph(activeContract, precedentFilter),
    [activeContract, precedentFilter]
  );

  const signatureCertificate = useMemo(
    () =>
      generateSignatureCertificate(
        activeContract,
        evaluation,
        ledger,
        verification,
        '2026-12-04T04:30:00.000Z'
      ),
    [activeContract, evaluation, ledger, verification]
  );

  const handleSelectContract = (contractId: string) => {
    setTamperedBackup(null);
    setQuorumMessage(null);
    setSelectedGraphNode(null);
    setPrecedentFilter(null);
    setWorkspace((prev) => ({ ...prev, activeContractId: contractId }));
    const nextContract = workspace.contracts.find((c) => c.contractId === contractId);
    if (nextContract) {
      setMcpPayloadText(
        JSON.stringify(
          {
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: {
              name: 'evaluate_contract_redlines',
              arguments: { contractOrIssueKey: nextContract.jiraIssueKey }
            }
          },
          null,
          2
        )
      );
    }
  };

  const handleStanceChange = async (clauseId: ClauseId, stance: ClauseStance) => {
    setQuorumMessage(null);
    const updated = await updateClauseStanceBridge(
      workspace,
      activeContract.contractId,
      clauseId,
      stance
    );
    setWorkspace(updated);
  };

  const handleApplyAllFallbacks = async () => {
    setQuorumMessage(null);
    const updated = await applyAllFallbacksBridge(workspace, activeContract.contractId);
    setWorkspace(updated);
  };

  const handleResetDemo = async () => {
    setTamperedBackup(null);
    setQuorumMessage(null);
    setMcpResponse(null);
    const reset = await resetWorkspaceBridge(workspace);
    setWorkspace(reset);
    setSelectedClauseId('liability_cap');
  };

  const handleQuickApprover = (key: string, defaultDecision: ApprovalDecision, text: string) => {
    setApproverKey(key);
    setDecision(defaultDecision);
    setRationale(text);
    setQuorumMessage(null);
  };

  const handleSubmitQuorum = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuorumMessage(null);

    const isSelfApprovalTest = approverKey === 'requester_self';
    const approver = isSelfApprovalTest
      ? {
          accountId: activeContract.requester.accountId,
          displayName: activeContract.requester.displayName,
          approverRole: 'GENERAL_COUNSEL' as ApproverRole
        }
      : {
          accountId: COUNSEL_DIRECTORY[approverKey].accountId,
          displayName: COUNSEL_DIRECTORY[approverKey].displayName,
          approverRole: COUNSEL_DIRECTORY[approverKey].approverRole!
        };

    const result = await recordQuorumDecisionBridge(workspace, {
      contractId: activeContract.contractId,
      decision,
      approverId: approver.accountId,
      approverName: approver.displayName,
      approverRole: approver.approverRole,
      rationale,
      postJiraComment: false
    });

    if (!result.ok) {
      setQuorumMessage({
        tone: 'error',
        text: result.error ?? 'Governance check blocked this sign-off.'
      });
      return;
    }

    setWorkspace(result.workspace);
    const nextEval = result.workspace.evaluations[activeContract.contractId];
    setQuorumMessage({
      tone: 'ok',
      text: `Sealed SHA-256 receipt for ${approver.displayName} (${ROLE_LABELS[approver.approverRole]}). Verdict is now ${VERDICT_META[nextEval.verdict].label}.`
    });
  };

  const handleToggleTamperDrill = () => {
    if (tamperedBackup) {
      setWorkspace(tamperedBackup);
      setTamperedBackup(null);
      setQuorumMessage({
        tone: 'ok',
        text: 'Restored verified SHA-256 receipt ledger.'
      });
      return;
    }
    if (ledger.length === 0) {
      setQuorumMessage({
        tone: 'error',
        text: 'Seal at least one counsel receipt first to test tamper detection.'
      });
      return;
    }
    setTamperedBackup(workspace);
    const tampered = runTamperDrillLocal(workspace, activeContract.contractId);
    setWorkspace(tampered);
    setQuorumMessage({
      tone: 'error',
      text: 'Tamper Drill triggered: altering sealed receipt payload immediately invalidated the SHA-256 chain and halted signature release.'
    });
  };

  const handleCopyCertificate = async (kind: 'cert' | 'adf') => {
    const content =
      kind === 'cert'
        ? JSON.stringify(signatureCertificate, null, 2)
        : JSON.stringify(exportLegalBriefAdf(activeContract, evaluation, ledger, verification), null, 2);
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      // Clipboard fallback in headless browser
    }
    setCopiedKind(kind);
    window.setTimeout(() => setCopiedKind(null), 1800);
  };

  const loadMcpPreset = (preset: 'evaluate' | 'precedents' | 'fallback' | 'approve') => {
    setMcpError(null);
    const presets: Record<typeof preset, Record<string, unknown>> = {
      evaluate: {
        jsonrpc: '2.0',
        id: 101,
        method: 'tools/call',
        params: {
          name: 'evaluate_contract_redlines',
          arguments: { contractOrIssueKey: activeContract.jiraIssueKey }
        }
      },
      precedents: {
        jsonrpc: '2.0',
        id: 102,
        method: 'tools/call',
        params: {
          name: 'lookup_clause_precedents',
          arguments: {
            contractOrIssueKey: activeContract.jiraIssueKey,
            clauseId: 'liability_cap'
          }
        }
      },
      fallback: {
        jsonrpc: '2.0',
        id: 103,
        method: 'tools/call',
        params: {
          name: 'apply_fallback_clause',
          arguments: {
            contractOrIssueKey: activeContract.jiraIssueKey,
            clauseId: 'liability_cap',
            stance: 'approved_fallback'
          }
        }
      },
      approve: {
        jsonrpc: '2.0',
        id: 104,
        method: 'tools/call',
        params: {
          name: 'approve_clause_exception',
          arguments: {
            contractOrIssueKey: activeContract.jiraIssueKey,
            decision: 'approve_exception',
            approverId: COUNSEL_DIRECTORY.gc_claire.accountId,
            approverName: COUNSEL_DIRECTORY.gc_claire.displayName,
            approverRole: 'GENERAL_COUNSEL',
            rationale:
              'Rovo MCP counsel exception sign-off aligned with CONF-PB-801 3.0x super-cap guardrail.'
          }
        }
      }
    };
    setMcpPayloadText(JSON.stringify(presets[preset], null, 2));
  };

  const handleRunMcpRpc = async () => {
    setMcpError(null);
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(mcpPayloadText) as Record<string, unknown>;
    } catch {
      setMcpError('Request body must be valid JSON-RPC 2.0.');
      return;
    }
    const { response, workspace: nextWorkspace } = await invokeMcpRpcBridge(workspace, parsed);
    setMcpResponse(response);
    setWorkspace(nextWorkspace);
  };

  const structuredMcpOutput = useMemo(() => {
    const result = mcpResponse?.result as
      | {
          structuredContent?: {
            ok?: boolean;
            summary?: string;
            reasoningTrace?: string[];
          };
        }
      | undefined;
    return result?.structuredContent ?? null;
  }, [mcpResponse]);

  const verdictMeta = VERDICT_META[evaluation.verdict];

  return (
    <div className="app-shell">
      {/* Quiet top navigation bar */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <span className="brand-mark" aria-hidden="true">
              <Scale size={16} strokeWidth={1.6} />
            </span>
            <div className="brand-text">
              <span className="brand-name">ClauseGuard Forge</span>
              <span className="brand-divider" aria-hidden="true">
                /
              </span>
              <span className="brand-context mono">{activeContract.jiraIssueKey}</span>
            </div>
            <span className="mode-tag">
              {workspace.mode === 'forge-live' ? 'Atlassian Forge' : 'Standalone Desk'}
            </span>
          </div>

          <div className="deal-controls">
            <div className="deal-switcher" role="group" aria-label="Select customer contract">
              {workspace.contracts.map((deal) => {
                const ev = workspace.evaluations[deal.contractId];
                const isActive = deal.contractId === activeContract.contractId;
                return (
                  <button
                    key={deal.contractId}
                    type="button"
                    className={`deal-btn ${isActive ? 'is-active' : ''}`}
                    onClick={() => handleSelectContract(deal.contractId)}
                  >
                    <span
                      className={`status-dot dot-${VERDICT_META[ev.verdict].tone}`}
                      aria-hidden="true"
                    />
                    <span className="mono">{deal.jiraIssueKey}</span>
                    <span className="deal-btn-name">{deal.counterpartyName.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="btn-ghost"
              onClick={handleResetDemo}
              title="Reset contracts and SHA-256 ledger"
            >
              <RotateCcw size={15} strokeWidth={1.5} />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        {/* Contract Header & Executive Signature Gate Band */}
        <section className="gate-header-sheet" aria-label="Contract redline summary">
          <div className="gate-headline-col">
            <div className="gate-meta-row">
              <span className={`verdict-badge tone-${verdictMeta.tone}`}>
                {evaluation.verdict === 'READY_FOR_SIGNATURE' ? (
                  <ShieldCheck size={15} strokeWidth={1.6} />
                ) : evaluation.verdict === 'QUORUM_REQUIRED' ? (
                  <AlertTriangle size={15} strokeWidth={1.6} />
                ) : (
                  <ShieldAlert size={15} strokeWidth={1.6} />
                )}
                <span>{verdictMeta.label}</span>
              </span>
              <span className="meta-caption mono">
                {activeContract.contractId} · {activeContract.documentType}
              </span>
              <span className="meta-caption">
                Sponsor: {activeContract.requester.displayName}
              </span>
            </div>

            <h1 className="deal-title">{activeContract.counterpartyName}</h1>
            <p className="verdict-copy">{evaluation.verdictSummary}</p>

            <div className="gate-actions-row">
              {evaluation.blockerCount > 0 ? (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleApplyAllFallbacks}
                  data-testid="apply-all-fallbacks-btn"
                >
                  <span>Apply approved fallbacks ({evaluation.blockerCount})</span>
                  <ArrowRight size={15} strokeWidth={1.6} />
                </button>
              ) : evaluation.verdict === 'QUORUM_REQUIRED' ? (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setActiveTab('quorum')}
                  data-testid="open-quorum-btn"
                >
                  <span>Route to counsel quorum</span>
                  <ArrowRight size={15} strokeWidth={1.6} />
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setActiveTab('quorum')}
                  data-testid="view-certificate-btn"
                >
                  <FileCheck2 size={15} strokeWidth={1.6} />
                  <span>Inspect SHA-256 certificate</span>
                </button>
              )}

              <button
                type="button"
                className="btn-secondary"
                onClick={() => setActiveTab('precedents')}
              >
                <GitBranch size={15} strokeWidth={1.5} />
                <span>Teamwork Graph precedents</span>
              </button>
            </div>
          </div>

          <div className="gate-metrics-grid">
            <div className="metric-cell">
              <span className="metric-label">Annual value</span>
              <span className="metric-value mono">{formatUsd(activeContract.acvUsd)}</span>
              <span className="metric-sub mono">
                {activeContract.termMonths}m · {formatUsd(activeContract.tcvUsd)} TCV
              </span>
            </div>

            <div className="metric-cell">
              <span className="metric-label">Liability exposure</span>
              <span
                className={`metric-value mono ${
                  evaluation.aggregateExposureUsd === null ? 'text-redline' : ''
                }`}
                data-testid="exposure-figure"
              >
                {evaluation.aggregateExposureUsd === null
                  ? 'Uncapped'
                  : formatUsd(evaluation.aggregateExposureUsd)}
              </span>
              <span className="metric-sub mono">
                {evaluation.effectiveCapMultiple === null
                  ? 'Policy max 3.0x ACV'
                  : `${evaluation.effectiveCapMultiple.toFixed(1)}x ACV super-cap`}
              </span>
            </div>

            <div className="metric-cell">
              <span className="metric-label">Deal risk score</span>
              <span className="metric-value mono" data-testid="risk-score-figure">
                {evaluation.dealRiskScore} / 100
              </span>
              <div className="risk-meter" aria-hidden="true">
                <div
                  className={`risk-meter-fill tone-${verdictMeta.tone}`}
                  style={{ width: `${Math.max(4, evaluation.dealRiskScore)}%` }}
                />
              </div>
            </div>

            <div className="metric-cell">
              <span className="metric-label">Counsel quorum</span>
              <span className="metric-value mono" data-testid="quorum-figure">
                {evaluation.quorum.satisfiedRoles.length} /{' '}
                {evaluation.quorum.requiredRoles.length}
              </span>
              <span className="metric-sub">
                {evaluation.quorum.missingRoles.length === 0
                  ? 'Quorum satisfied'
                  : `Need ${evaluation.quorum.missingRoles.map((r) => ROLE_SHORT_LABELS[r]).join(', ')}`}
              </span>
            </div>
          </div>
        </section>

        {/* Sub-navigation desk tabs */}
        <nav className="desk-tabs" aria-label="ClauseGuard workspaces">
          <button
            type="button"
            className={`desk-tab ${activeTab === 'redline' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('redline')}
            data-testid="tab-redline"
          >
            <FileDiff size={16} strokeWidth={1.5} />
            <span>Redline diff &amp; fallback</span>
            <span className="tab-count mono">
              {evaluation.blockerCount} blocked
            </span>
          </button>

          <button
            type="button"
            className={`desk-tab ${activeTab === 'precedents' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('precedents')}
            data-testid="tab-precedents"
          >
            <GitBranch size={16} strokeWidth={1.5} />
            <span>Precedent lineage</span>
            <span className="tab-count mono">{activeContract.precedents.length} deals</span>
          </button>

          <button
            type="button"
            className={`desk-tab ${activeTab === 'quorum' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('quorum')}
            data-testid="tab-quorum"
          >
            <UserCheck size={16} strokeWidth={1.5} />
            <span>Quorum &amp; SHA-256 ledger</span>
            <span className="tab-count mono">{ledger.length} receipts</span>
          </button>

          <button
            type="button"
            className={`desk-tab ${activeTab === 'mcp' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('mcp')}
            data-testid="tab-mcp"
          >
            <Terminal size={16} strokeWidth={1.5} />
            <span>Rovo &amp; MCP inspector</span>
            <span className="tab-count mono">4 tools</span>
          </button>
        </nav>

        {/* TAB 1: Side-by-Side Clause Redline Diff & Fallback Negotiator */}
        {activeTab === 'redline' && (
          <section className="redline-split" aria-label="Clause redline diff negotiator">
            <aside className="clause-rail">
              <div className="panel-head">
                <h2 className="panel-title">Contract clauses</h2>
                <span className="panel-meta mono">
                  {evaluation.clearedCount} cleared · {evaluation.escalationCount} fallback ·{' '}
                  {evaluation.blockerCount} blocked
                </span>
              </div>

              <div className="clause-list" role="listbox" aria-label="MSA and DPA clauses">
                {evaluation.clauseResults.map((clause) => {
                  const isSelected = clause.clauseId === selectedClauseSpec.clauseId;
                  const tone =
                    clause.severity === 'BLOCKER'
                      ? 'redline'
                      : clause.severity === 'ESCALATE'
                        ? 'amber'
                        : 'forest';
                  return (
                    <button
                      key={clause.clauseId}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`clause-row ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => setSelectedClauseId(clause.clauseId)}
                      data-testid={`clause-row-${clause.clauseId}`}
                    >
                      <span className="clause-section mono">{clause.sectionRef}</span>
                      <div className="clause-row-body">
                        <span className="clause-row-title">{clause.title}</span>
                        <span className="clause-row-sub">{STANCE_LABELS[clause.stance]}</span>
                      </div>
                      <div className="clause-row-right">
                        <span className={`severity-pill tone-${tone}`}>
                          {clause.severity === 'BLOCKER'
                            ? 'Blocker'
                            : clause.severity === 'ESCALATE'
                              ? 'Fallback'
                              : 'Cleared'}
                        </span>
                        <span className="clause-pts mono">+{clause.riskPoints}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            <div className="diff-sheet">
              <div className="diff-sheet-header">
                <div>
                  <div className="diff-title-row">
                    <span className="section-index-badge mono">
                      {selectedClauseSpec.sectionRef}
                    </span>
                    <h2 className="diff-clause-title">{selectedClauseSpec.title}</h2>
                  </div>
                  <p className="diff-playbook-ref">
                    <BookOpen size={14} strokeWidth={1.5} />
                    <span>
                      Playbook <strong className="mono">{selectedClauseSpec.playbookPageId}</strong>{' '}
                      — {selectedClauseSpec.playbookTitle}
                    </span>
                  </p>
                </div>

                <div
                  className="stance-segmented"
                  role="radiogroup"
                  aria-label="Negotiated clause stance"
                >
                  {(
                    ['counterparty_redline', 'approved_fallback', 'corporate_standard'] as ClauseStance[]
                  ).map((stanceOption) => {
                    const active = selectedClauseSpec.stance === stanceOption;
                    return (
                      <button
                        key={stanceOption}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={`stance-btn ${active ? 'is-active' : ''} stance-${stanceOption}`}
                        onClick={() => handleStanceChange(selectedClauseSpec.clauseId, stanceOption)}
                        data-testid={`stance-${stanceOption}`}
                      >
                        {STANCE_LABELS[stanceOption]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Side-by-side redline comparison */}
              <div className="diff-columns">
                <article className="diff-column col-baseline">
                  <div className="diff-col-head">
                    <span>Corporate standard baseline</span>
                    <span className="mono">{selectedClauseSpec.sectionRef}</span>
                  </div>
                  <p className="diff-prose">
                    {selectedClauseSpec.stance === 'counterparty_redline'
                      ? highlightSegments(
                          selectedClauseSpec.corporateStandardText,
                          selectedClauseSpec.diffDeletions,
                          'redline-del'
                        )
                      : selectedClauseSpec.corporateStandardText}
                  </p>
                </article>

                <article
                  className={`diff-column col-active tone-${
                    selectedClauseEval.severity === 'BLOCKER'
                      ? 'redline'
                      : selectedClauseEval.severity === 'ESCALATE'
                        ? 'amber'
                        : 'forest'
                  }`}
                >
                  <div className="diff-col-head">
                    <span>Active draft · {STANCE_LABELS[selectedClauseSpec.stance]}</span>
                    <span className="mono">{selectedClauseEval.exposureLabel}</span>
                  </div>
                  <p className="diff-prose">
                    {selectedClauseSpec.stance === 'counterparty_redline'
                      ? highlightSegments(
                          selectedClauseSpec.counterpartyRedlineText,
                          selectedClauseSpec.diffInsertions,
                          'redline-ins'
                        )
                      : selectedClauseEval.activeText}
                  </p>
                </article>
              </div>

              {/* Deterministic policy finding & remediation footer */}
              <div className="policy-footer">
                <div className="policy-finding">
                  <span className="finding-label">Deterministic policy finding</span>
                  <p className="finding-text">{selectedClauseEval.policyTrigger}</p>
                  <p className="guidance-text">{selectedClauseSpec.fallbackGuidance}</p>
                </div>

                <div className="policy-quorum-meta">
                  <span className="finding-label">Required quorum roles</span>
                  <div className="role-chip-row">
                    {selectedClauseEval.requiredRoles.length === 0 ? (
                      <span className="role-chip is-cleared">No exception needed</span>
                    ) : (
                      selectedClauseEval.requiredRoles.map((role) => {
                        const signed = evaluation.quorum.satisfiedRoles.includes(role);
                        return (
                          <span
                            key={role}
                            className={`role-chip ${signed ? 'is-cleared' : 'is-pending'}`}
                          >
                            {signed ? <Check size={13} strokeWidth={1.8} /> : null}
                            <span>{ROLE_LABELS[role]}</span>
                          </span>
                        );
                      })
                    )}
                  </div>
                  <button
                    type="button"
                    className="link-action"
                    onClick={() => {
                      setPrecedentFilter(selectedClauseSpec.clauseId);
                      setActiveTab('precedents');
                    }}
                  >
                    <span>Inspect Teamwork Graph precedents for {selectedClauseSpec.sectionRef}</span>
                    <ArrowRight size={14} strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 2: Teamwork Graph Precedent Lineage */}
        {activeTab === 'precedents' && (
          <section className="precedents-section" aria-label="Teamwork Graph precedent lineage">
            <div className="sheet-card">
              <div className="sheet-card-head">
                <div>
                  <h2 className="panel-title">Teamwork Graph precedent lineage</h2>
                  <p className="panel-sub">{filteredPrecedentGraph.summary}</p>
                </div>
                <div className="filter-bar" role="group" aria-label="Filter precedents by clause">
                  <button
                    type="button"
                    className={`filter-btn ${precedentFilter === null ? 'is-active' : ''}`}
                    onClick={() => setPrecedentFilter(null)}
                  >
                    All clauses
                  </button>
                  {(['liability_cap', 'breach_sla', 'venue_termination', 'data_residency'] as ClauseId[]).map(
                    (cid) => {
                      const c = activeContract.clauses.find((item) => item.clauseId === cid);
                      return (
                        <button
                          key={cid}
                          type="button"
                          className={`filter-btn ${precedentFilter === cid ? 'is-active' : ''}`}
                          onClick={() => setPrecedentFilter(cid)}
                        >
                          <span className="mono">{c?.sectionRef}</span>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <PrecedentGraphSvg
                graph={filteredPrecedentGraph}
                selectedNodeId={selectedGraphNode?.id ?? null}
                onSelectNode={(node) => setSelectedGraphNode(node)}
              />

              {selectedGraphNode && (
                <div className="node-inspector">
                  <div className="node-inspector-left">
                    <span className="finding-label">Selected Teamwork Graph node</span>
                    <strong className="node-inspector-title">{selectedGraphNode.label}</strong>
                    <span className="node-inspector-sub">{selectedGraphNode.sublabel}</span>
                  </div>
                  <code className="urn-pill mono">{selectedGraphNode.urn}</code>
                </div>
              )}
            </div>

            <div className="precedents-grid">
              {filteredPrecedentGraph.precedents.length === 0 ? (
                <div className="sheet-card empty-note">
                  No prior customer exceptions match this clause filter on {activeContract.jiraIssueKey}. Select All clauses to inspect full deal lineage.
                </div>
              ) : (
                filteredPrecedentGraph.precedents.map((prec) => (
                  <article key={prec.precedentId} className="sheet-card precedent-card">
                    <div className="precedent-card-top">
                      <span className="mono precedent-key">{prec.jiraIssueKey}</span>
                      <span className="mono precedent-quarter">
                        {prec.signedQuarter} · {formatUsd(prec.acvUsd)} ACV
                      </span>
                    </div>
                    <h3 className="precedent-customer">{prec.customerName}</h3>
                    <p className="precedent-summary">{prec.outcomeSummary}</p>
                    <div className="precedent-meta-foot">
                      <span>
                        Signed by {prec.approverName} ({ROLE_LABELS[prec.approverRole]})
                      </span>
                      <span className="mono">{prec.confluencePlaybookPageId}</span>
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        )}

        {/* TAB 3: Counsel Quorum Sign-Off Desk & SHA-256 Signature Ledger */}
        {activeTab === 'quorum' && (
          <section className="quorum-layout" aria-label="Counsel quorum and SHA-256 ledger">
            <div className="quorum-top-grid">
              {/* Left: Counsel Sign-Off Desk */}
              <div className="sheet-card">
                <div className="sheet-card-head">
                  <div>
                    <h2 className="panel-title">Counsel quorum sign-off desk</h2>
                    <p className="panel-sub">
                      Independent GC, VP Finance, and Security Counsel sign-off required for Tier-1 fallback exceptions. Deal sponsor ({activeContract.requester.displayName}) is blocked from self-approval.
                    </p>
                  </div>
                </div>

                <div className="quorum-roles-list">
                  {(['GENERAL_COUNSEL', 'VP_FINANCE', 'SECURITY_COUNSEL'] as ApproverRole[]).map(
                    (role) => {
                      const required = evaluation.quorum.requiredRoles.includes(role);
                      const signed = evaluation.quorum.satisfiedRoles.includes(role);
                      const dirKey =
                        role === 'GENERAL_COUNSEL'
                          ? 'gc_claire'
                          : role === 'VP_FINANCE'
                            ? 'fin_marcus'
                            : 'sec_priya';
                      const person = COUNSEL_DIRECTORY[dirKey];
                      return (
                        <div key={role} className="quorum-role-row">
                          <div className="quorum-role-info">
                            <span
                              className={`status-dot ${
                                signed ? 'dot-forest' : required ? 'dot-amber' : 'dot-muted'
                              }`}
                            />
                            <div>
                              <div className="quorum-role-name">{ROLE_LABELS[role]}</div>
                              <div className="quorum-role-person">{person.displayName}</div>
                            </div>
                          </div>
                          <div className="quorum-role-actions">
                            <span
                              className={`severity-pill ${
                                signed
                                  ? 'tone-forest'
                                  : required
                                    ? 'tone-amber'
                                    : 'tone-neutral'
                              }`}
                            >
                              {signed ? 'Signed' : required ? 'Required' : 'Optional'}
                            </span>
                            {required && !signed && (
                              <button
                                type="button"
                                className="btn-inline"
                                onClick={() =>
                                  handleQuickApprover(
                                    dirKey,
                                    evaluation.quorum.missingRoles.length === 1 &&
                                      evaluation.blockerCount === 0
                                      ? 'approve_signature'
                                      : 'approve_exception',
                                    `Independent ${ROLE_LABELS[role]} review confirmed Approved Fallback clauses and Teamwork Graph precedents for ${activeContract.jiraIssueKey}.`
                                  )
                                }
                                data-testid={`prefill-${role}`}
                              >
                                Select
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>

                <form className="quorum-form" onSubmit={handleSubmitQuorum}>
                  <div className="form-row-two">
                    <label className="field">
                      <span className="field-label">Signatory</span>
                      <select
                        value={approverKey}
                        onChange={(e) => setApproverKey(e.target.value)}
                        className="input-control"
                        data-testid="approver-select"
                      >
                        <option value="gc_claire">Claire Whitmore — General Counsel</option>
                        <option value="fin_marcus">Marcus Chen — VP Finance</option>
                        <option value="sec_priya">Priya Nair — Security Counsel</option>
                        <option value="requester_self">
                          {activeContract.requester.displayName} — Deal Sponsor (Test self-approval block)
                        </option>
                      </select>
                    </label>

                    <label className="field">
                      <span className="field-label">Decision</span>
                      <select
                        value={decision}
                        onChange={(e) => setDecision(e.target.value as ApprovalDecision)}
                        className="input-control"
                        data-testid="decision-select"
                      >
                        <option value="approve_exception">Approve fallback exception</option>
                        <option value="approve_signature">Approve for signature</option>
                        <option value="reject_redline">Reject redline package</option>
                      </select>
                    </label>
                  </div>

                  <label className="field">
                    <span className="field-label">Signed legal &amp; commercial rationale</span>
                    <textarea
                      rows={2}
                      value={rationale}
                      onChange={(e) => setRationale(e.target.value)}
                      className="input-control"
                      data-testid="rationale-input"
                    />
                  </label>

                  {quorumMessage && (
                    <div
                      className={`inline-alert ${
                        quorumMessage.tone === 'ok' ? 'alert-forest' : 'alert-redline'
                      }`}
                      role="status"
                      data-testid="quorum-feedback"
                    >
                      {quorumMessage.text}
                    </div>
                  )}

                  <div className="form-actions">
                    <button
                      type="submit"
                      className="btn-primary"
                      data-testid="seal-receipt-btn"
                    >
                      <Lock size={15} strokeWidth={1.6} />
                      <span>Seal SHA-256 receipt</span>
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={handleToggleTamperDrill}
                      data-testid="tamper-drill-btn"
                    >
                      <span>{tamperedBackup ? 'Restore verified chain' : 'Run tamper drill'}</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Right: Signature Approval Certificate Export */}
              <div className="sheet-card certificate-card">
                <div className="sheet-card-head">
                  <div>
                    <h2 className="panel-title">Signature approval certificate</h2>
                    <p className="panel-sub">
                      Deterministic FIPS 180-4 digest binding contract stances, risk score, and quorum head hash.
                    </p>
                  </div>
                  <span
                    className={`severity-pill tone-${
                      verification.valid ? verdictMeta.tone : 'redline'
                    }`}
                  >
                    {verification.valid ? 'Chain valid' : 'Tamper detected'}
                  </span>
                </div>

                <dl className="cert-kv-list">
                  <div className="cert-kv">
                    <dt>Certificate ID</dt>
                    <dd className="mono">{signatureCertificate.certificateId}</dd>
                  </div>
                  <div className="cert-kv">
                    <dt>Verdict</dt>
                    <dd className="mono">{signatureCertificate.verdict}</dd>
                  </div>
                  <div className="cert-kv">
                    <dt>Exposure ceiling</dt>
                    <dd className="mono">{signatureCertificate.exposureSummary}</dd>
                  </div>
                  <div className="cert-kv">
                    <dt>Ledger head SHA-256</dt>
                    <dd className="mono hash-break">{signatureCertificate.ledgerHeadHash}</dd>
                  </div>
                  <div className="cert-kv">
                    <dt>Certificate digest</dt>
                    <dd className="mono hash-break">{signatureCertificate.certificateDigest}</dd>
                  </div>
                </dl>

                <div className="cert-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => handleCopyCertificate('cert')}
                    data-testid="copy-cert-btn"
                  >
                    {copiedKind === 'cert' ? (
                      <CheckCircle2 size={15} strokeWidth={1.6} />
                    ) : (
                      <Copy size={15} strokeWidth={1.5} />
                    )}
                    <span>
                      {copiedKind === 'cert' ? 'Copied JSON certificate' : 'Copy JSON certificate'}
                    </span>
                  </button>

                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => handleCopyCertificate('adf')}
                  >
                    {copiedKind === 'adf' ? (
                      <CheckCircle2 size={15} strokeWidth={1.6} />
                    ) : (
                      <Copy size={15} strokeWidth={1.5} />
                    )}
                    <span>{copiedKind === 'adf' ? 'Copied Jira ADF brief' : 'Copy Jira ADF brief'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Tamper-Evident Receipt Chain Table */}
            <div className="sheet-card">
              <div className="sheet-card-head">
                <div>
                  <h2 className="panel-title">Hash-chained signature receipt ledger</h2>
                  <p className="panel-sub">{verification.reason}</p>
                </div>
                <span className="mono panel-meta">{ledger.length} sealed entries</span>
              </div>

              {ledger.length === 0 ? (
                <div className="empty-note">
                  No counsel sign-offs recorded yet for {activeContract.jiraIssueKey}. Use the Quorum Sign-Off Desk above to seal the first SHA-256 receipt.
                </div>
              ) : (
                <div className="table-scroll">
                  <table className="ledger-table">
                    <thead>
                      <tr>
                        <th>Seq</th>
                        <th>Receipt</th>
                        <th>Role &amp; signatory</th>
                        <th>Decision</th>
                        <th>Risk</th>
                        <th>Rationale</th>
                        <th>SHA-256 digest</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ledger.map((entry) => (
                        <tr
                          key={entry.receiptId}
                          className={
                            !verification.valid && verification.brokenAtSeq === entry.seq
                              ? 'row-tampered'
                              : ''
                          }
                        >
                          <td className="mono">#{entry.seq}</td>
                          <td className="mono">{entry.receiptId}</td>
                          <td>
                            <div className="table-primary">{entry.approverName}</div>
                            <div className="table-sub">{ROLE_LABELS[entry.approverRole]}</div>
                          </td>
                          <td className="mono">{entry.decision}</td>
                          <td className="mono">{entry.dealRiskScoreAtSignoff}/100</td>
                          <td className="rationale-cell">{entry.rationale}</td>
                          <td className="mono hash-cell" title={entry.receiptHash}>
                            {entry.receiptHash.slice(0, 16)}…
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 4: Rovo Agent & MCP JSON-RPC 2.0 Live Tool Inspector */}
        {activeTab === 'mcp' && (
          <section className="mcp-grid" aria-label="Rovo Agent and MCP JSON-RPC inspector">
            <div className="sheet-card">
              <div className="sheet-card-head">
                <div>
                  <h2 className="panel-title">Rovo Agent &amp; MCP JSON-RPC 2.0 request</h2>
                  <p className="panel-sub">
                    Executes live against the Forge MCP webtrigger handler (`evaluate_contract_redlines`, `lookup_clause_precedents`, `apply_fallback_clause`, `approve_clause_exception`).
                  </p>
                </div>
              </div>

              <div className="preset-bar">
                <button
                  type="button"
                  className="filter-btn"
                  onClick={() => loadMcpPreset('evaluate')}
                  data-testid="mcp-preset-evaluate"
                >
                  evaluate_contract_redlines
                </button>
                <button
                  type="button"
                  className="filter-btn"
                  onClick={() => loadMcpPreset('precedents')}
                  data-testid="mcp-preset-precedents"
                >
                  lookup_clause_precedents
                </button>
                <button
                  type="button"
                  className="filter-btn"
                  onClick={() => loadMcpPreset('fallback')}
                  data-testid="mcp-preset-fallback"
                >
                  apply_fallback_clause
                </button>
                <button
                  type="button"
                  className="filter-btn"
                  onClick={() => loadMcpPreset('approve')}
                  data-testid="mcp-preset-approve"
                >
                  approve_clause_exception
                </button>
              </div>

              <textarea
                rows={12}
                className="code-editor mono"
                value={mcpPayloadText}
                onChange={(e) => setMcpPayloadText(e.target.value)}
                aria-label="MCP JSON-RPC 2.0 payload"
              />

              {mcpError && <div className="inline-alert alert-redline">{mcpError}</div>}

              <div className="form-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleRunMcpRpc}
                  data-testid="run-mcp-btn"
                >
                  <Terminal size={15} strokeWidth={1.6} />
                  <span>Execute MCP JSON-RPC</span>
                </button>
              </div>
            </div>

            <div className="sheet-card">
              <div className="sheet-card-head">
                <div>
                  <h2 className="panel-title">Grounded Rovo trace &amp; JSON-RPC response</h2>
                  <p className="panel-sub">
                    Deterministic policy output grounded in Jira deal state, Confluence playbooks, and Teamwork Graph precedents.
                  </p>
                </div>
              </div>

              {structuredMcpOutput?.reasoningTrace && (
                <ol className="trace-list" data-testid="mcp-trace-list">
                  {structuredMcpOutput.reasoningTrace.map((step, index) => (
                    <li key={index} className="trace-item">
                      <span className="trace-num mono">0{index + 1}</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              )}

              <pre className="code-output mono" data-testid="mcp-response-pre">
                {mcpResponse
                  ? JSON.stringify(mcpResponse, null, 2)
                  : '// Select a preset and click Execute MCP JSON-RPC to inspect the live response.'}
              </pre>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
