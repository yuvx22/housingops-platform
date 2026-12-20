"use client";

import { Building2, History, Pencil, ShieldCheck, TriangleAlert } from "lucide-react";
import { useState, useTransition } from "react";

import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import StatusPill from "@/components/ui/StatusPill";
import {
  renameBuilding,
  renameUnit,
  setBuildingStatus,
  setUnitStatus,
} from "@/lib/actions/inventory-admin";
import type { getAdminBuildingDetail, getAdminBuildings } from "@/lib/queries/inventory-admin";

type LoadBuildingDetail = (buildingId: string) => Promise<ReturnType<typeof getAdminBuildingDetail>>;

type AdminBuilding = ReturnType<typeof getAdminBuildings>[number];
type AdminBuildingDetail = NonNullable<ReturnType<typeof getAdminBuildingDetail>>;

type InventoryAdminEditorProps = {
  buildings: AdminBuilding[];
  initialDetail: AdminBuildingDetail | null;
  loadBuildingDetail: LoadBuildingDetail;
};

function ProvenanceBadge({ sourceConfidence }: { sourceConfidence: string }) {
  return sourceConfidence === "confirmed" ? (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-semibold text-cyan-300"
      title="Originally established by the verified structural import"
    >
      <ShieldCheck size={11} />
      Verified
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
      <TriangleAlert size={11} />
      Needs review
    </span>
  );
}

export default function InventoryAdminEditor({
  buildings,
  initialDetail,
  loadBuildingDetail,
}: InventoryAdminEditorProps) {
  const [selectedBuildingId, setSelectedBuildingId] = useState(initialDetail?.building.id ?? buildings[0]?.id ?? "");
  const [detail, setDetail] = useState<AdminBuildingDetail | null>(initialDetail);
  const [buildingNameDraft, setBuildingNameDraft] = useState(initialDetail?.building.displayName ?? "");
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [unitNameDraft, setUnitNameDraft] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function selectBuilding(buildingId: string) {
    setSelectedBuildingId(buildingId);
    setMessage(null);
    setEditingUnitId(null);
    startTransition(async () => {
      const nextDetail = await loadBuildingDetail(buildingId);
      setDetail(nextDetail);
      setBuildingNameDraft(nextDetail?.building.displayName ?? "");
    });
  }

  async function refresh() {
    const nextDetail = await loadBuildingDetail(selectedBuildingId);
    setDetail(nextDetail);
    setBuildingNameDraft(nextDetail?.building.displayName ?? "");
  }

  async function handleRenameBuilding() {
    if (!detail) return;
    const result = await renameBuilding(detail.building.id, buildingNameDraft);
    setMessage("error" in result ? result.error : "Building renamed.");
    if (!("error" in result)) await refresh();
  }

  async function handleBuildingStatusToggle() {
    if (!detail) return;
    const nextStatus = detail.building.status === "active" ? "inactive" : "active";
    const result = await setBuildingStatus(detail.building.id, nextStatus);
    setMessage("error" in result ? result.error : `Building ${nextStatus === "active" ? "restored" : "deactivated"}.`);
    if (!("error" in result)) await refresh();
  }

  async function handleRenameUnit(unitId: string) {
    const result = await renameUnit(unitId, unitNameDraft);
    setMessage("error" in result ? result.error : "Unit renamed.");
    if (!("error" in result)) {
      setEditingUnitId(null);
      await refresh();
    }
  }

  async function handleUnitStatusToggle(unitId: string, currentStatus: string) {
    const nextStatus = currentStatus === "active" ? "inactive" : "active";
    const result = await setUnitStatus(unitId, nextStatus);
    setMessage("error" in result ? result.error : `Unit ${nextStatus === "active" ? "restored" : "deactivated"}.`);
    if (!("error" in result)) await refresh();
  }

  return (
    <MotionSection
      eyebrow="Admin Only"
      title="Building & Unit Editor"
      helper="Rename, deactivate, or restore real persisted inventory records. Every change writes an audit entry."
    >
      {message ? (
        <div className="mb-4 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-300">
          {message}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className="max-h-[560px] overflow-y-auto rounded-xl border border-slate-800 bg-slate-950">
          {buildings.map((building) => (
            <button
              key={building.id}
              type="button"
              data-testid="admin-building-button"
              onClick={() => selectBuilding(building.id)}
              className={`flex w-full items-center justify-between gap-2 border-b border-slate-800 px-3 py-2.5 text-left text-sm transition last:border-b-0 ${
                building.id === selectedBuildingId
                  ? "bg-cyan-500/10 text-cyan-200"
                  : "text-slate-300 hover:bg-slate-900"
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <Building2 size={14} className="shrink-0 text-slate-500" />
                <span className="truncate">{building.displayName}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                {building.status === "inactive" ? (
                  <StatusPill tone="neutral">Inactive</StatusPill>
                ) : null}
                <span className="text-xs text-slate-500">{building.activeUnitCount}/{building.unitCount}</span>
              </span>
            </button>
          ))}
        </div>

        <div className={isPending ? "opacity-60" : ""}>
          {!detail ? (
            <GlassCard glow="none" interactive={false} padding="p-5">
              <p className="text-sm text-slate-400">Select a building to edit.</p>
            </GlassCard>
          ) : (
            <div className="space-y-4">
              <GlassCard glow="none" interactive={false} padding="p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <ProvenanceBadge sourceConfidence={detail.building.sourceConfidence} />
                  <StatusPill tone={detail.building.status === "active" ? "cyan" : "neutral"} dot>
                    {detail.building.status === "active" ? "Active" : "Inactive"}
                  </StatusPill>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    value={buildingNameDraft}
                    onChange={(event) => setBuildingNameDraft(event.target.value)}
                    className="flex-1 min-w-[220px] rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-semibold text-slate-100 outline-none focus:border-cyan-500"
                  />
                  <button
                    type="button"
                    onClick={handleRenameBuilding}
                    disabled={buildingNameDraft.trim() === detail.building.displayName}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    <Pencil size={14} />
                    Rename
                  </button>
                  <button
                    type="button"
                    data-testid="admin-building-status-toggle"
                    onClick={handleBuildingStatusToggle}
                    className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
                  >
                    {detail.building.status === "active" ? "Deactivate" : "Restore"}
                  </button>
                </div>
              </GlassCard>

              <GlassCard glow="none" interactive={false} padding="p-5">
                <h3 className="text-sm font-semibold text-slate-200">
                  Units ({detail.units.length})
                </h3>
                <div className="mt-3 max-h-[320px] space-y-2 overflow-y-auto">
                  {detail.units.map((unit) => (
                    <div
                      key={unit.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <ProvenanceBadge sourceConfidence={unit.sourceConfidence} />
                        {editingUnitId === unit.id ? (
                          <input
                            autoFocus
                            value={unitNameDraft}
                            onChange={(event) => setUnitNameDraft(event.target.value)}
                            className="w-40 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-slate-100 outline-none focus:border-cyan-500"
                          />
                        ) : (
                          <span className="truncate text-sm font-medium text-slate-200">
                            {unit.displayName}
                          </span>
                        )}
                        <span className="hidden shrink-0 text-xs text-slate-500 sm:inline">
                          {unit.floorName}
                        </span>
                        <StatusPill tone={unit.status === "active" ? "cyan" : "neutral"}>
                          {unit.status === "active" ? "Active" : "Inactive"}
                        </StatusPill>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {editingUnitId === unit.id ? (
                          <button
                            type="button"
                            onClick={() => handleRenameUnit(unit.id)}
                            className="rounded-lg bg-cyan-500 px-2.5 py-1 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                          >
                            Save
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUnitId(unit.id);
                              setUnitNameDraft(unit.displayName);
                            }}
                            className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800"
                          >
                            Rename
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleUnitStatusToggle(unit.id, unit.status)}
                          className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800"
                        >
                          {unit.status === "active" ? "Deactivate" : "Restore"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </GlassCard>

              <GlassCard glow="none" interactive={false} padding="p-5">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                  <History size={14} />
                  Edit history
                </h3>
                <div className="mt-3 space-y-2">
                  {detail.auditTrail.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No edits recorded yet — this building still reflects its original verified import.
                    </p>
                  ) : (
                    detail.auditTrail.map((entry) => (
                      <div key={entry.id} className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm">
                        <p className="text-slate-300">{entry.summary}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {entry.actorName} · {entry.createdAt}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </GlassCard>
            </div>
          )}
        </div>
      </div>
    </MotionSection>
  );
}
