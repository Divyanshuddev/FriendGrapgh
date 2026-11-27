"use client";

import React, { memo } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";
import type { Connection } from "@/types";

export interface ConnectionFlowEdgeData extends Record<string, unknown> {
  connection: Connection;
  isHighlighted?: boolean;
  isDimmed?: boolean;
  onSelectEdge?: (conn: Connection) => void;
}

export type ConnectionFlowEdge = Edge<ConnectionFlowEdgeData, "connectionEdge">;

function ConnectionEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
  markerEnd,
}: EdgeProps<ConnectionFlowEdge>) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const conn = data?.connection;
  const color = data?.isHighlighted
    ? "#28A879"
    : selected
    ? "#635BDB"
    : conn?.color || "#635BDB";
  const isDimmed = data?.isDimmed;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: color,
          strokeWidth: data?.isHighlighted || selected ? 3 : 2,
          opacity: isDimmed ? 0.16 : 0.9,
          transition: "opacity 0.15s ease, stroke-width 0.15s ease",
        }}
      />
      {conn && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: "all",
              opacity: isDimmed ? 0.2 : 1,
            }}
            className="nodrag nopan"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                data?.onSelectEdge?.(conn);
              }}
              style={{
                borderColor: data?.isHighlighted || selected ? color : undefined,
                color: data?.isHighlighted ? "#28A879" : undefined,
              }}
              className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--bg-surface)] border border-[var(--border)] shadow-xs text-[var(--text-main)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors whitespace-nowrap"
            >
              {conn.relationship_type}
              {conn.is_directed ? " →" : ""}
            </button>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const ConnectionEdge = memo(ConnectionEdgeComponent);
