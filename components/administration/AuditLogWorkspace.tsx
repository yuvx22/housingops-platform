"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import StatusPill, { type PillTone } from "@/components/ui/StatusPill";
import type { AuditableEntityType } from "@/db/schema";
import type { AuditLogEntry } from "@/lib/queries/audit-log";

type AuditLogWorkspaceProps = {
  entries: AuditLogEntry[];
  actorOptions: string[];
};

type EntityTypeFilter = "All entity types" | AuditableEntityType;

const entityTypeOptions: EntityTypeFilter[] = [
  "All entity types",
  "inspection",
  "inspection_item",
  "issue",
  "task",
  "work_order",
  "unit_room",
  "building",
  "vendor",
  "checkout",
];

const entityTypeLabels: Record<AuditableEntityType, string> = {
  inspection: "Inspection",
  inspection_item: "Inspection Item",
  issue: "Issue",
  task: "Task",
  work_order: "Work Order",
  unit_room: "Unit / Room",
  building: "Building",
  vendor: "Vendor",
  checkout: "Checkout",
};

function getOriginTone(originType: AuditLogEntry["originType"]): PillTone {
  return originType === "ai" ? "purple" : "cyan";
}

export default function AuditLogWorkspace({ entries, actorOptions }: AuditLogWorkspaceProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [entityTypeFilter, setEntityTypeFilter] = useState<EntityTypeFilter>("All entity types");
  const [actorFilter, setActorFilter] = useState("All actors");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  function resetFilters() {
    setSearchQuery("");
    setEntityTypeFilter("All entity types");
    setActorFilter("All actors");
  }

  const filteredEntries = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return entries.filter((entry) => {
      const matchesSearch =
        normalizedSearch.length === 0 ||
        [entry.entityId, entry.action, entry.summary, entry.actorName].some((value) =>
          value.toLowerCase().includes(normalizedSearch),
        );

      const matchesEntityType = entityTypeFilter === "All entity types" || entry.entityType === entityTypeFilter;
      const matchesActor = actorFilter === "All actors" || entry.actorName === actorFilter;

      return matchesSearch && matchesEntityType && matchesActor;
    });
  }, [entries, entityTypeFilter, actorFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <GlassCard glow="none" interactive={false} padding="p-5">
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr_1fr]">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Search</span>
            <div className="relative mt-2">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600"
              />
              <input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search entity id, action, summary, or actor"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500"
              />
            </div>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Entity type</span>
            <select
              value={entityTypeFilter}
              onChange={(event) => setEntityTypeFilter(event.target.value as EntityTypeFilter)}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {entityTypeOptions.map((option) => (
                <option key={option} value={option}>
                  {option === "All entity types" ? option : entityTypeLabels[option]}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Actor</span>
            <select
              value={actorFilter}
              onChange={(event) => setActorFilter(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              <option value="All actors">All actors</option>
              {actorOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        </div>
      </GlassCard>

      <MotionSection
        padding="p-5"
        eyebrow="Audit Trail"
        title={`${filteredEntries.length} of ${entries.length} entries`}
        helper="Every human and AI mutation, attributed and diffed — read-only"
      >
        {filteredEntries.length === 0 ? (
          <EmptyState
            className="mt-2"
            title="No audit entries found"
            description="No audit log entries match the current search and filters. Clear the filters to see the full trail."
            actions={
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
              >
                Reset filters
              </button>
            }
          />
        ) : (
          <div className="space-y-3">
            {filteredEntries.map((entry) => {
              const isExpanded = expandedId === entry.id;
              const diffFields = entry.diff ? Object.entries(entry.diff) : [];

              return (
                <article
                  key={entry.id}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill tone="neutral">{entityTypeLabels[entry.entityType]}</StatusPill>
                        <StatusPill tone={getOriginTone(entry.originType)}>
                          {entry.originType === "ai" ? "AI" : "Human"}
                        </StatusPill>
                        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                          {entry.action.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="text-sm leading-6 text-slate-200">{entry.summary}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>{entry.actorName}</span>
                        <span aria-hidden>·</span>
                        <span>{entry.createdAt}</span>
                        <span aria-hidden>·</span>
                        {entry.entityHref ? (
                          <Link href={entry.entityHref} className="font-medium text-cyan-400 hover:text-cyan-300">
                            {entry.entityId}
                          </Link>
                        ) : (
                          <span className="font-mono">{entry.entityId}</span>
                        )}
                      </div>
                    </div>

                    {diffFields.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                        className="shrink-0 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
                      >
                        {isExpanded ? "Hide diff" : "View diff"}
                      </button>
                    ) : null}
                  </div>

                  {isExpanded && diffFields.length > 0 ? (
                    <div className="mt-3 grid gap-2 border-t border-slate-800 pt-3 sm:grid-cols-2">
                      {diffFields.map(([field, change]) => (
                        <div key={field} className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{field}</p>
                          <p className="mt-1 text-sm text-slate-400 line-through decoration-slate-600">
                            {String(change.before ?? "—")}
                          </p>
                          <p className="mt-1 text-sm text-slate-100">{String(change.after ?? "—")}</p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </MotionSection>
    </div>
  );
}
