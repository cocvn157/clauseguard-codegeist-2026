import { describe, expect, it } from 'vitest';
import {
  applyClauseStance,
  evaluateClause,
  formatUsd,
  getActiveClauseText
} from '../src/engine/clauseGuardEngine';
import { cloneContracts } from '../src/engine/fixtures';
import type { ClauseId } from '../src/engine/types';

function getHeliosClause(clauseId: ClauseId) {
  const helios = cloneContracts()[0];
  const clause = helios.clauses.find((c) => c.clauseId === clauseId);
  if (!clause) throw new Error(`Missing clause ${clauseId}`);
  return { helios, clause };
}

describe('ClauseGuard 6 deterministic commercial redline rules', () => {
  it('flags uncapped liability redline as BLOCKER with null exposure and GC + VP Finance quorum', () => {
    const { helios, clause } = getHeliosClause('liability_cap');
    const result = evaluateClause(clause, helios.acvUsd);
    expect(result.severity).toBe('BLOCKER');
    expect(result.exposureUsd).toBeNull();
    expect(result.riskPoints).toBe(28);
    expect(result.requiredRoles).toEqual(['GENERAL_COUNSEL', 'VP_FINANCE']);
    expect(result.exposureLabel).toContain('Uncapped');
  });

  it('flags >3.0x ACV finite super-cap breach as BLOCKER with exact dollar exposure math', () => {
    const northridge = cloneContracts()[1];
    const clause = northridge.clauses.find((c) => c.clauseId === 'liability_cap')!;
    const redlined = { ...clause, stance: 'counterparty_redline' as const };
    const result = evaluateClause(redlined, northridge.acvUsd);
    expect(result.severity).toBe('BLOCKER');
    expect(result.exposureUsd).toBe(Math.round(5.0 * 720000));
    expect(result.exposureLabel).toContain('$3,600,000');
  });

  it('evaluates liability_cap approved_fallback as ESCALATE with 3.0x super-cap math', () => {
    const { helios, clause } = getHeliosClause('liability_cap');
    const updated = { ...clause, stance: 'approved_fallback' as const };
    const result = evaluateClause(updated, helios.acvUsd);
    expect(result.severity).toBe('ESCALATE');
    expect(result.riskPoints).toBe(10);
    expect(result.exposureUsd).toBe(1440000);
    expect(result.requiredRoles).toEqual(['GENERAL_COUNSEL', 'VP_FINANCE']);
  });

  it('evaluates liability_cap corporate_standard as CLEARED with zero risk points', () => {
    const { helios, clause } = getHeliosClause('liability_cap');
    const updated = { ...clause, stance: 'corporate_standard' as const };
    const result = evaluateClause(updated, helios.acvUsd);
    expect(result.severity).toBe('CLEARED');
    expect(result.riskPoints).toBe(0);
    expect(result.exposureUsd).toBe(960000);
    expect(result.requiredRoles).toEqual([]);
  });

  it('flags non-mutual IP indemnification as BLOCKER requiring General Counsel', () => {
    const { helios, clause } = getHeliosClause('ip_indemnity');
    const result = evaluateClause(clause, helios.acvUsd);
    expect(result.severity).toBe('BLOCKER');
    expect(result.riskPoints).toBe(18);
    expect(result.requiredRoles).toEqual(['GENERAL_COUNSEL']);
  });

  it('evaluates ip_indemnity approved_fallback as ESCALATE and corporate_standard as CLEARED', () => {
    const { helios, clause } = getHeliosClause('ip_indemnity');
    const fb = evaluateClause({ ...clause, stance: 'approved_fallback' }, helios.acvUsd);
    const std = evaluateClause({ ...clause, stance: 'corporate_standard' }, helios.acvUsd);
    expect(fb.severity).toBe('ESCALATE');
    expect(fb.riskPoints).toBe(6);
    expect(std.severity).toBe('CLEARED');
    expect(std.riskPoints).toBe(0);
  });

  it('flags unilateral AI model training & publicity redline as BLOCKER requiring GC + Security Counsel', () => {
    const { helios, clause } = getHeliosClause('ai_data_rights');
    const result = evaluateClause(clause, helios.acvUsd);
    expect(result.severity).toBe('BLOCKER');
    expect(result.riskPoints).toBe(20);
    expect(result.requiredRoles).toEqual(['GENERAL_COUNSEL', 'SECURITY_COUNSEL']);
  });

  it('evaluates ai_data_rights approved_fallback as ESCALATE requiring Security Counsel only', () => {
    const { helios, clause } = getHeliosClause('ai_data_rights');
    const result = evaluateClause({ ...clause, stance: 'approved_fallback' }, helios.acvUsd);
    expect(result.severity).toBe('ESCALATE');
    expect(result.riskPoints).toBe(5);
    expect(result.requiredRoles).toEqual(['SECURITY_COUNSEL']);
  });

  it('clears ai_data_rights under corporate_standard', () => {
    const { helios, clause } = getHeliosClause('ai_data_rights');
    const result = evaluateClause({ ...clause, stance: 'corporate_standard' }, helios.acvUsd);
    expect(result.severity).toBe('CLEARED');
    expect(result.riskPoints).toBe(0);
    expect(result.requiredRoles).toEqual([]);
  });

  it('flags sub-24-hour breach notification SLA (12h) as BLOCKER requiring Security Counsel', () => {
    const { helios, clause } = getHeliosClause('breach_sla');
    const result = evaluateClause(clause, helios.acvUsd);
    expect(result.severity).toBe('BLOCKER');
    expect(result.riskPoints).toBe(16);
    expect(result.exposureLabel).toContain('12h');
    expect(result.requiredRoles).toEqual(['SECURITY_COUNSEL']);
  });

  it('flags 18-hour EMEA DPA breach SLA as BLOCKER and 36-hour fallback as ESCALATE', () => {
    const kestrel = cloneContracts()[2];
    const clause = kestrel.clauses.find((c) => c.clauseId === 'breach_sla')!;
    const blocked = evaluateClause(clause, kestrel.acvUsd);
    const fallback = evaluateClause({ ...clause, stance: 'approved_fallback' }, kestrel.acvUsd);
    const standard = evaluateClause({ ...clause, stance: 'corporate_standard' }, kestrel.acvUsd);
    expect(blocked.severity).toBe('BLOCKER');
    expect(fallback.severity).toBe('ESCALATE');
    expect(fallback.exposureLabel).toContain('36h');
    expect(standard.severity).toBe('CLEARED');
    expect(standard.exposureLabel).toContain('72h');
  });

  it('flags 30-day Termination for Convenience + Swiss ICC as BLOCKER requiring GC + VP Finance', () => {
    const { helios, clause } = getHeliosClause('venue_termination');
    const result = evaluateClause(clause, helios.acvUsd);
    expect(result.severity).toBe('BLOCKER');
    expect(result.riskPoints).toBe(12);
    expect(result.policyTrigger).toContain('ASC 606');
    expect(result.requiredRoles).toEqual(['GENERAL_COUNSEL', 'VP_FINANCE']);
  });

  it('evaluates NY AAA committed-term fallback as ESCALATE and Delaware standard as CLEARED', () => {
    const { helios, clause } = getHeliosClause('venue_termination');
    const fb = evaluateClause({ ...clause, stance: 'approved_fallback' }, helios.acvUsd);
    const std = evaluateClause({ ...clause, stance: 'corporate_standard' }, helios.acvUsd);
    expect(fb.severity).toBe('ESCALATE');
    expect(fb.requiredRoles).toEqual(['GENERAL_COUNSEL']);
    expect(std.severity).toBe('CLEARED');
    expect(std.riskPoints).toBe(0);
  });

  it('flags missing EU 2021 SCCs and physical datacenter audit demand as BLOCKER', () => {
    const kestrel = cloneContracts()[2];
    const clause = kestrel.clauses.find((c) => c.clauseId === 'data_residency')!;
    const blocked = evaluateClause(clause, kestrel.acvUsd);
    expect(blocked.severity).toBe('BLOCKER');
    expect(blocked.riskPoints).toBe(14);
    expect(blocked.requiredRoles).toEqual(['GENERAL_COUNSEL', 'SECURITY_COUNSEL']);
  });

  it('evaluates data_residency approved_fallback as ESCALATE and corporate_standard as CLEARED', () => {
    const kestrel = cloneContracts()[2];
    const clause = kestrel.clauses.find((c) => c.clauseId === 'data_residency')!;
    const fb = evaluateClause({ ...clause, stance: 'approved_fallback' }, kestrel.acvUsd);
    const std = evaluateClause({ ...clause, stance: 'corporate_standard' }, kestrel.acvUsd);
    expect(fb.severity).toBe('ESCALATE');
    expect(fb.requiredRoles).toEqual(['SECURITY_COUNSEL']);
    expect(std.severity).toBe('CLEARED');
    expect(std.riskPoints).toBe(0);
  });

  it('returns active text corresponding to each clause stance and formats USD cleanly', () => {
    const { helios, clause } = getHeliosClause('liability_cap');
    expect(getActiveClauseText(clause)).toBe(clause.counterpartyRedlineText);
    const switched = applyClauseStance(helios, 'liability_cap', 'approved_fallback');
    const updatedClause = switched.clauses.find((c) => c.clauseId === 'liability_cap')!;
    expect(getActiveClauseText(updatedClause)).toBe(clause.approvedFallbackText);
    expect(formatUsd(1440000)).toBe('$1,440,000');
  });
});
