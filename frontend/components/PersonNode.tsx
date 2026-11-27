"use client";

import React, { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { ChevronDown, ChevronRight, Link2, MapPin, Star } from "lucide-react";
import type { NodeStyle, Person } from "@/types";
import { Avatar } from "./Avatar";

export interface PersonFlowNodeData extends Record<string, unknown> {
  person: Person;
  nodeStyle: NodeStyle;
  degree: number;
  isHighlighted?: boolean;
  isDimmed?: boolean;
  highlightLabel?: string | null;
  isCollapsed?: boolean;
  onToggleCollapse?: (personId: string) => void;
}

export type PersonFlowNode = Node<PersonFlowNodeData, "personNode">;

function PersonNodeComponent({ data, selected }: NodeProps<PersonFlowNode>) {
  const {
    person,
    nodeStyle,
    degree,
    isHighlighted,
    isDimmed,
    highlightLabel,
    isCollapsed,
    onToggleCollapse,
  } = data;

  const accent = nodeStyle.color || "#635BDB";
  const shape = nodeStyle.shape || "rounded";
  const size = nodeStyle.size || "md";
  const showDetails = nodeStyle.showDetails !== false;
  const badgeText = nodeStyle.badgeText || person.relationship_category || "Friend";

  const widthClass =
    size === "sm" ? "min-w-[165px] max-w-[190px]" : size === "lg" ? "min-w-[245px] max-w-[280px]" : "min-w-[205px] max-w-[235px]";

  const handleClass =
    "!w-3 !h-3 !bg-[var(--bg-surface)] !border-2 hover:!scale-125 transition-transform " +
    (selected ? "!opacity-100" : "!opacity-60 hover:!opacity-100");

  const ringStyle = selected
    ? { boxShadow: `0 0 0 3px ${accent}40, 0 10px 25px rgba(15, 23, 42, 0.14)`, borderColor: accent }
    : isHighlighted
    ? { boxShadow: `0 0 0 3px #28A87950, 0 8px 20px rgba(40, 168, 121, 0.2)`, borderColor: "#28A879" }
    : undefined;

  return (
    <div
      style={ringStyle}
      className={`relative group bg-[var(--bg-surface)] border border-[var(--border)] transition-all duration-150 ${
        shape === "circle"
          ? "rounded-full p-3 w-36 h-36 flex flex-col items-center justify-center text-center shadow-md"
          : shape === "compact"
          ? "rounded-full px-3.5 py-2 flex items-center gap-2.5 shadow-sm"
          : `${widthClass} rounded-2xl shadow-sm`
      } ${isDimmed ? "opacity-25 saturate-50" : "opacity-100"}`}
    >
      {/* n8n-inspired 4-way handles */}
      <Handle
        type="target"
        position={Position.Left}
        id="left"
        style={{ borderColor: accent }}
        className={handleClass}
      />
      <Handle
        type="source"
        position={Position.Right}
        id="right"
        style={{ borderColor: accent }}
        className={handleClass}
      />
      <Handle
        type="target"
        position={Position.Top}
        id="top"
        style={{ borderColor: accent }}
        className={handleClass}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        style={{ borderColor: accent }}
        className={handleClass}
      />

      {highlightLabel && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--success)] text-white shadow-xs whitespace-nowrap z-10">
          {highlightLabel}
        </span>
      )}

      {shape === "circle" && (
        <>
          <Avatar
            name={person.name}
            photoUrl={person.photo_url}
            size="md"
            accentColor={accent}
          />
          <p className="mt-1.5 text-xs font-semibold text-[var(--text-main)] truncate max-w-[115px]">
            {person.name}
          </p>
          <span
            style={{ color: accent }}
            className="text-[10px] font-medium truncate max-w-[110px]"
          >
            {badgeText}
          </span>
        </>
      )}

      {shape === "compact" && (
        <>
          <Avatar
            name={person.name}
            photoUrl={person.photo_url}
            size="sm"
            accentColor={accent}
          />
          <div className="min-w-0 pr-1">
            <p className="text-xs font-semibold text-[var(--text-main)] truncate max-w-[130px]">
              {person.name}
            </p>
            <p className="text-[10px] text-[var(--text-muted)] truncate">{badgeText}</p>
          </div>
          <span
            style={{ backgroundColor: `${accent}18`, color: accent }}
            className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold"
          >
            {degree}
          </span>
        </>
      )}

      {(shape === "rounded" || shape === "profile") && (
        <>
          {/* Top accent bar like n8n workflow nodes */}
          <div
            style={{ backgroundColor: accent }}
            className={`h-1.5 w-full rounded-t-2xl ${shape === "profile" ? "h-2.5" : ""}`}
          />
          <div className="p-3">
            <div className="flex items-start gap-2.5">
              <Avatar
                name={person.name}
                photoUrl={person.photo_url}
                size={size === "lg" ? "md" : "sm"}
                accentColor={accent}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <p className="text-xs font-bold text-[var(--text-main)] truncate">
                    {person.name}
                  </p>
                  {person.is_favorite && (
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                  )}
                </div>
                <span
                  style={{ backgroundColor: `${accent}18`, color: accent }}
                  className="inline-block mt-0.5 px-2 py-0.5 rounded-md text-[10px] font-semibold truncate max-w-full"
                >
                  {badgeText}
                </span>
              </div>
            </div>

            {showDetails && (
              <div className="mt-2.5 pt-2 border-t border-[var(--border)] flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                <div className="flex items-center gap-1 min-w-0 truncate">
                  {person.location ? (
                    <>
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{person.location}</span>
                    </>
                  ) : person.company ? (
                    <span className="truncate">{person.company}</span>
                  ) : (
                    <span className="opacity-60">No location</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {person.groups.slice(0, 3).map((g) => (
                    <span
                      key={g.id}
                      title={g.name}
                      style={{ backgroundColor: g.color }}
                      className="w-2 h-2 rounded-full"
                    />
                  ))}
                  <span
                    title={`${degree} connections`}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--bg-muted)] text-[10px] font-semibold text-[var(--text-main)]"
                  >
                    <Link2 className="w-2.5 h-2.5" />
                    {degree}
                  </span>
                </div>
              </div>
            )}

            {shape === "profile" && person.job_title && (
              <p className="mt-1.5 text-[10px] text-[var(--text-muted)] truncate">
                {person.job_title}
                {person.company ? ` @ ${person.company}` : ""}
              </p>
            )}
          </div>
        </>
      )}

      {onToggleCollapse && degree > 0 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse(person.id);
          }}
          title={isCollapsed ? "Expand connected cluster" : "Collapse connected cluster"}
          className="nodrag absolute -bottom-2.5 right-3 w-5 h-5 rounded-full bg-[var(--bg-surface)] border border-[var(--border)] shadow-xs flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--primary)] opacity-0 group-hover:opacity-100 transition-opacity"
        >
          {isCollapsed ? (
            <ChevronRight className="w-3 h-3" />
          ) : (
            <ChevronDown className="w-3 h-3" />
          )}
        </button>
      )}
    </div>
  );
}

export const PersonNode = memo(PersonNodeComponent);
