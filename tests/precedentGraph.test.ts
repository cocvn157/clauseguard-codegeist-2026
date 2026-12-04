import { describe, expect, it } from 'vitest';
import { buildPrecedentGraph } from '../src/engine/clauseGuardEngine';
import { cloneContracts } from '../src/engine/fixtures';

describe('Teamwork Graph precedent lineage lookup', () => {
  it('maps contract root, 3 historical Jira precedents, Confluence playbooks, and counsel approvers for Helios', () => {
    const helios = cloneContracts()[0];
    const graph = buildPrecedentGraph(helios);

    expect(graph.contractId).toBe('MSA-2026-HEL-01');
    expect(graph.precedents).toHaveLength(3);
    expect(graph.nodes.filter((n) => n.kind === 'CONTRACT')).toHaveLength(1);
    expect(graph.nodes.filter((n) => n.kind === 'JIRA_PRECEDENT')).toHaveLength(3);
    expect(graph.nodes.filter((n) => n.kind === 'CONFLUENCE_PLAYBOOK')).toHaveLength(3);
    expect(graph.nodes.filter((n) => n.kind === 'COUNSEL_APPROVER')).toHaveLength(3);
    expect(graph.edges.some((e) => e.relation === 'PRECEDENT_MATCH')).toBe(true);
    expect(graph.edges.some((e) => e.relation === 'GOVERNED_BY')).toBe(true);
    expect(graph.edges.some((e) => e.relation === 'APPROVED_BY')).toBe(true);
    expect(graph.edges.some((e) => e.relation === 'ESCALATES_TO')).toBe(true);
  });

  it('filters Teamwork Graph lineage cleanly to a specific clauseId (liability_cap)', () => {
    const helios = cloneContracts()[0];
    const graph = buildPrecedentGraph(helios, 'liability_cap');

    expect(graph.clauseFilter).toBe('liability_cap');
    expect(graph.precedents).toHaveLength(1);
    expect(graph.precedents[0].jiraIssueKey).toBe('LEGAL-488');
    expect(graph.nodes.filter((n) => n.kind === 'CONFLUENCE_PLAYBOOK')).toHaveLength(1);
    expect(graph.nodes.find((n) => n.kind === 'CONFLUENCE_PLAYBOOK')?.urn).toBe('tg:page:CONF-PB-801');
  });

  it('preserves canonical Teamwork Graph URN namespaces on every node', () => {
    const helios = cloneContracts()[0];
    const graph = buildPrecedentGraph(helios);

    for (const node of graph.nodes) {
      expect(node.urn.startsWith('tg:')).toBe(true);
    }
    expect(graph.nodes.find((n) => n.kind === 'CONTRACT')?.urn).toBe('tg:deal:msa-2026-hel-01');
  });

  it('deduplicates counsel approver nodes shared across precedent history and active quorum desk', () => {
    const helios = cloneContracts()[0];
    const graph = buildPrecedentGraph(helios);
    const ids = graph.nodes.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('returns zero precedent deals gracefully when filtering by a clause without prior exceptions', () => {
    const helios = cloneContracts()[0];
    const graph = buildPrecedentGraph(helios, 'data_residency');
    expect(graph.precedents).toHaveLength(0);
    expect(graph.nodes.filter((n) => n.kind === 'JIRA_PRECEDENT')).toHaveLength(0);
    expect(graph.nodes.filter((n) => n.kind === 'COUNSEL_APPROVER')).toHaveLength(3);
  });

  it('maps EMEA data_residency precedent LEGAL-590 on Kestrel DPA-2026-KST-03', () => {
    const kestrel = cloneContracts()[2];
    const graph = buildPrecedentGraph(kestrel, 'data_residency');
    expect(graph.precedents).toHaveLength(1);
    expect(graph.precedents[0].customerName).toBe('Rheinland Freight AG');
    expect(graph.precedents[0].confluencePlaybookPageId).toBe('CONF-PB-602');
  });
});
