import React from 'react';
import type { PrecedentGraphNode, PrecedentGraphResult } from '../../src/engine/types';

interface PrecedentGraphSvgProps {
  graph: PrecedentGraphResult;
  selectedNodeId: string | null;
  onSelectNode: (node: PrecedentGraphNode) => void;
}

const COLUMN_X: Record<PrecedentGraphNode['kind'], number> = {
  CONTRACT: 24,
  JIRA_PRECEDENT: 256,
  CONFLUENCE_PLAYBOOK: 492,
  COUNSEL_APPROVER: 724
};

const NODE_WIDTH = 196;
const NODE_HEIGHT = 58;

const KIND_STYLES: Record<
  PrecedentGraphNode['kind'],
  { fill: string; stroke: string; badge: string; badgeText: string }
> = {
  CONTRACT: {
    fill: '#132238',
    stroke: '#132238',
    badge: 'Active deal',
    badgeText: '#FAF8F4'
  },
  JIRA_PRECEDENT: {
    fill: '#FFFFFF',
    stroke: '#9F1239',
    badge: 'Jira precedent',
    badgeText: '#9F1239'
  },
  CONFLUENCE_PLAYBOOK: {
    fill: '#FFFFFF',
    stroke: '#B45309',
    badge: 'Confluence playbook',
    badgeText: '#B45309'
  },
  COUNSEL_APPROVER: {
    fill: '#FFFFFF',
    stroke: '#065F46',
    badge: 'Counsel quorum',
    badgeText: '#065F46'
  }
};

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export const PrecedentGraphSvg: React.FC<PrecedentGraphSvgProps> = ({
  graph,
  selectedNodeId,
  onSelectNode
}) => {
  const columns: Record<PrecedentGraphNode['kind'], PrecedentGraphNode[]> = {
    CONTRACT: [],
    JIRA_PRECEDENT: [],
    CONFLUENCE_PLAYBOOK: [],
    COUNSEL_APPROVER: []
  };

  for (const node of graph.nodes) {
    columns[node.kind].push(node);
  }

  const maxRows = Math.max(
    1,
    columns.CONTRACT.length,
    columns.JIRA_PRECEDENT.length,
    columns.CONFLUENCE_PLAYBOOK.length,
    columns.COUNSEL_APPROVER.length
  );

  const svgHeight = Math.max(264, 68 + maxRows * 76);
  const positions = new Map<string, { x: number; y: number }>();

  (Object.keys(columns) as PrecedentGraphNode['kind'][]).forEach((kind) => {
    const list = columns[kind];
    const totalColHeight = list.length * NODE_HEIGHT + Math.max(0, list.length - 1) * 18;
    const startY = Math.max(48, (svgHeight - totalColHeight) / 2 + 12);
    list.forEach((node, idx) => {
      positions.set(node.id, {
        x: COLUMN_X[kind],
        y: startY + idx * (NODE_HEIGHT + 18)
      });
    });
  });

  return (
    <div className="graph-svg-wrap">
      <svg
        viewBox={`0 0 944 ${svgHeight}`}
        width="100%"
        role="img"
        aria-label={`Teamwork Graph precedent lineage for ${graph.jiraIssueKey}`}
        className="precedent-svg"
      >
        <defs>
          <marker
            id="cg-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#6B788A" />
          </marker>
        </defs>

        {/* Quiet architectural column headers */}
        <text x="24" y="24" className="svg-col-label">
          Active customer MSA
        </text>
        <text x="256" y="24" className="svg-col-label">
          Signed Jira precedents
        </text>
        <text x="492" y="24" className="svg-col-label">
          Confluence playbooks
        </text>
        <text x="724" y="24" className="svg-col-label">
          Counsel signatories
        </text>

        {/* Relationship edges */}
        {graph.edges.map((edge, idx) => {
          const fromPos = positions.get(edge.from);
          const toPos = positions.get(edge.to);
          if (!fromPos || !toPos) return null;
          const x1 = fromPos.x + NODE_WIDTH;
          const y1 = fromPos.y + NODE_HEIGHT / 2;
          const x2 = toPos.x - 4;
          const y2 = toPos.y + NODE_HEIGHT / 2;
          const cx = (x1 + x2) / 2;
          const isDirectEscalation = edge.relation === 'ESCALATES_TO';
          const pathD = isDirectEscalation
            ? `M ${x1} ${y1 + 14} C ${x1 + 90} ${svgHeight - 16}, ${x2 - 90} ${svgHeight - 16}, ${x2} ${y2}`
            : `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;
          return (
            <path
              key={`${edge.from}-${edge.to}-${idx}`}
              d={pathD}
              fill="none"
              stroke={isDirectEscalation ? 'rgba(19, 34, 56, 0.20)' : 'rgba(19, 34, 56, 0.34)'}
              strokeWidth={isDirectEscalation ? 1.2 : 1.5}
              strokeDasharray={isDirectEscalation ? '4 4' : undefined}
              markerEnd="url(#cg-arrow)"
            />
          );
        })}

        {/* Graph nodes */}
        {graph.nodes.map((node) => {
          const pos = positions.get(node.id);
          if (!pos) return null;
          const style = KIND_STYLES[node.kind];
          const isSelected = selectedNodeId === node.id;
          const isDark = node.kind === 'CONTRACT';
          return (
            <g
              key={node.id}
              transform={`translate(${pos.x}, ${pos.y})`}
              onClick={() => onSelectNode(node)}
              className="svg-node"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectNode(node);
                }
              }}
            >
              <rect
                width={NODE_WIDTH}
                height={NODE_HEIGHT}
                rx="8"
                fill={style.fill}
                stroke={isSelected ? '#132238' : style.stroke}
                strokeWidth={isSelected ? 2.2 : 1.25}
              />
              <text
                x="12"
                y="18"
                fill={isDark ? '#D5DCE6' : style.badgeText}
                fontSize="10.5"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="500"
              >
                {style.badge}
              </text>
              <text
                x="12"
                y="34"
                fill={isDark ? '#FFFFFF' : '#132238'}
                fontSize="12"
                fontFamily="IBM Plex Sans, sans-serif"
                fontWeight="500"
              >
                {truncate(node.label, 25)}
              </text>
              <text
                x="12"
                y="49"
                fill={isDark ? '#B7C4D4' : '#6B788A'}
                fontSize="10.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                {truncate(node.urn, 27)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
