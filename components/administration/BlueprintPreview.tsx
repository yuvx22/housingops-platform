"use client";

import {
  Building2,
  CircleAlert,
  CircleHelp,
  Info,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Upload,
} from "lucide-react";
import { useRef, useState, useTransition } from "react";

import GlassCard from "@/components/ui/GlassCard";
import { analyzeBlueprintWorkbook, generateDemoEnvironment, resetDemoEnvironment } from "@/lib/actions/blueprint";
import type { AnalyzeBlueprintResult, GenerateDemoEnvironmentResult } from "@/lib/actions/blueprint";
import type { Finding, FindingSeverity } from "@/lib/blueprint/findings";

const SEVERITY_STYLE: Record<FindingSeverity, { icon: typeof CircleAlert; classes: string; label: string }> = {
  ERROR: { icon: CircleAlert, classes: "border-red-500/40 bg-red-500/10 text-red-300", label: "Error" },
  WARNING: { icon: TriangleAlert, classes: "border-amber-500/40 bg-amber-500/10 text-amber-300", label: "Warning" },
  AMBIGUITY: { icon: CircleHelp, classes: "border-violet-500/40 bg-violet-500/10 text-violet-300", label: "Ambiguity" },
  INFO: { icon: Info, classes: "border-slate-600/40 bg-slate-700/20 text-slate-300", label: "Info" },
};

function FindingRow({ finding }: { finding: Finding }) {
  const style = SEVERITY_STYLE[finding.severity];
  const Icon = style.icon;
  return (
    <li className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${style.classes}`}>
      <Icon size={15} className="mt-0.5 shrink-0" />
      <div>
        <p>{finding.message}</p>
        {(finding.sheet || finding.row) && (
          <p className="mt-0.5 text-xs opacity-70">
            {finding.sheet}
            {finding.row ? ` · row ${finding.row}` : ""} · {finding.code}
          </p>
        )}
        {finding.suggestedCorrection && (
          <p className="mt-0.5 text-xs italic opacity-80">Suggested: {finding.suggestedCorrection}</p>
        )}
      </div>
    </li>
  );
}

type BlueprintPreviewProps = {
  // Generate/Reset are Admin-only mutations (see lib/blueprint/authorization.ts)
  // -- a Supervisor can still analyze/preview a workbook on this page, but
  // the buttons below are disabled for them rather than silently erroring
  // when the server action rejects them.
  canManageDemoEnvironment: boolean;
};

export default function BlueprintPreview({ canManageDemoEnvironment }: BlueprintPreviewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [analysis, setAnalysis] = useState<AnalyzeBlueprintResult | null>(null);
  const [generateResult, setGenerateResult] = useState<GenerateDemoEnvironmentResult | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [isAnalyzing, startAnalyzing] = useTransition();
  const [isGenerating, startGenerating] = useTransition();
  const [isResetting, startResetting] = useTransition();

  function handleAnalyze() {
    const file = fileInputRef.current?.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.set("workbook", file);
    setGenerateResult(null);
    startAnalyzing(async () => {
      const result = await analyzeBlueprintWorkbook(formData);
      setAnalysis(result);
    });
  }

  function handleGenerate() {
    if (!analysis?.ok) return;
    const token = analysis.token;
    startGenerating(async () => {
      const result = await generateDemoEnvironment(token);
      setGenerateResult(result);
    });
  }

  function handleReset() {
    startResetting(async () => {
      const result = await resetDemoEnvironment();
      setResetMessage(result.ok ? "Demo environment reset." : result.error);
      setGenerateResult(null);
    });
  }

  const blueprint = analysis?.ok ? analysis.blueprint : null;
  const findings = analysis?.ok ? analysis.findings : [];
  const plan = analysis?.ok ? analysis.plan : null;
  const blocked = findings.some((f) => f.severity === "ERROR");
  const findingCounts = findings.reduce<Record<FindingSeverity, number>>(
    (acc, f) => ({ ...acc, [f.severity]: acc[f.severity] + 1 }),
    { ERROR: 0, WARNING: 0, AMBIGUITY: 0, INFO: 0 },
  );

  return (
    <div className="space-y-6">
      <GlassCard glow="cyan" interactive={false}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
              <Upload size={18} className="text-cyan-400" />
              Blueprint workbook
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Upload a HousingOps Blueprint workbook (.xlsx) to validate and preview it. Nothing is written to any
              database until you explicitly click Generate below.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx"
              className="block text-sm text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-200 hover:file:bg-slate-700"
            />
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {isAnalyzing ? "Analyzing…" : "Analyze"}
            </button>
          </div>
        </div>
        {analysis && !analysis.ok && (
          <p className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {analysis.error}
          </p>
        )}
      </GlassCard>

      {blueprint && plan && (
        <>
          <GlassCard glow="none" interactive={false}>
            <h2 className="mb-3 text-lg font-semibold text-white">Validation findings</h2>
            <div className="mb-4 flex flex-wrap gap-2">
              {(Object.keys(SEVERITY_STYLE) as FindingSeverity[]).map((severity) => (
                <span
                  key={severity}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${SEVERITY_STYLE[severity].classes}`}
                >
                  {SEVERITY_STYLE[severity].label}: {findingCounts[severity]}
                </span>
              ))}
            </div>
            {findings.length === 0 ? (
              <p className="text-sm text-slate-400">No findings — this workbook is clean.</p>
            ) : (
              <ul className="space-y-2">
                {findings.map((finding, index) => (
                  <FindingRow key={index} finding={finding} />
                ))}
              </ul>
            )}
          </GlassCard>

          <GlassCard glow="none" interactive={false}>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-white">
              <Building2 size={18} className="text-cyan-400" />
              Hierarchy — {blueprint.organization.name}
            </h2>
            <div className="space-y-4">
              {blueprint.properties.map((property) => {
                const buildings = blueprint.buildings.filter((b) => b.propertyKey === property.key);
                return (
                  <div key={property.key} className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">
                    <p className="text-sm font-semibold text-slate-200">
                      {property.displayName}
                      {property.category && <span className="ml-2 text-xs font-normal text-slate-500">{property.category}</span>}
                    </p>
                    <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {buildings.map((building) => {
                        const units = blueprint.units
                          .filter((u) => u.buildingKey === building.key)
                          .sort((a, b) => (a.floor ?? 0) - (b.floor ?? 0) || a.displayNumber.localeCompare(b.displayNumber, undefined, { numeric: true }));
                        return (
                          <div key={building.key} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                            <p className="text-sm font-medium text-cyan-300">{building.displayName}</p>
                            <ul className="mt-1.5 space-y-0.5 text-xs text-slate-400">
                              {units.map((unit) => (
                                <li key={unit.key}>
                                  {unit.displayNumber} — {unit.floorPlanKey}
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>

          <GlassCard glow="none" interactive={false}>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-white">
              <Layers size={18} className="text-cyan-400" />
              Floor plans &amp; spaces
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              {blueprint.floorPlans.map((floorPlan) => {
                const spaces = blueprint.spaces
                  .filter((s) => s.floorPlanKey === floorPlan.key)
                  .sort((a, b) => a.order - b.order);
                return (
                  <div key={floorPlan.key} className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">
                    <p className="text-sm font-semibold text-slate-200">
                      {floorPlan.displayName}
                      {floorPlan.capacity && <span className="ml-2 text-xs font-normal text-slate-500">capacity {floorPlan.capacity}</span>}
                    </p>
                    <ul className="mt-2 space-y-1 text-xs text-slate-400">
                      {spaces.map((space) => (
                        <li key={space.key}>
                          {space.displayLabel}
                          <span className="text-slate-600"> · {space.category}</span>
                          {space.aliases.length > 0 && <span className="text-slate-600"> · aka {space.aliases.join(", ")}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </GlassCard>

          <div className="grid gap-6 md:grid-cols-2">
            <GlassCard glow="none" interactive={false}>
              <h2 className="mb-3 text-lg font-semibold text-white">Inspection configuration</h2>
              <ul className="space-y-1 text-sm text-slate-300">
                {blueprint.inspectionItems
                  .slice()
                  .sort((a, b) => a.order - b.order)
                  .map((item, index) => (
                    <li key={index}>
                      <span className="text-slate-500">
                        [{item.scope.type === "category" ? item.scope.category : `space: ${item.scope.spaceKey}`}]
                      </span>{" "}
                      {item.label}
                    </li>
                  ))}
              </ul>
            </GlassCard>

            <GlassCard glow="none" interactive={false}>
              <h2 className="mb-3 text-lg font-semibold text-white">Terminology</h2>
              {blueprint.terminology.length === 0 ? (
                <p className="text-sm text-slate-500">No terminology overrides — standard HousingOps labels used.</p>
              ) : (
                <ul className="space-y-1 text-sm text-slate-300">
                  {blueprint.terminology.map((mapping, index) => (
                    <li key={index}>
                      {mapping.standardTerm} → <span className="text-cyan-300">{mapping.displayLabel}</span>
                    </li>
                  ))}
                </ul>
              )}
              <h3 className="mb-2 mt-4 text-sm font-semibold text-white">Roles enabled</h3>
              <div className="flex flex-wrap gap-2">
                {blueprint.roles
                  .filter((r) => r.enabled)
                  .map((role) => (
                    <span key={role.roleKey} className="rounded-full border border-slate-700 px-2 py-0.5 text-xs text-slate-300">
                      {role.roleKey}
                    </span>
                  ))}
              </div>
            </GlassCard>
          </div>

          <GlassCard glow={blocked ? "red" : "emerald"} interactive={false}>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-white">
              <Sparkles size={18} className={blocked ? "text-red-400" : "text-emerald-400"} />
              Dry run — generation plan
            </h2>
            <div className="grid grid-cols-2 gap-2 text-sm text-slate-300 sm:grid-cols-3 lg:grid-cols-5">
              <div>Organizations: {plan.organizationCount}</div>
              <div>Properties: {plan.propertyCount}</div>
              <div>Buildings: {plan.buildingCount}</div>
              <div>Floor plans: {plan.floorPlanCount}</div>
              <div>Units: {plan.unitCount}</div>
              <div>Spaces: {plan.spaceCount}</div>
              <div>Inspection items: {plan.inspectionConfigItemCount}</div>
              <div>Terminology: {plan.terminologyMappingCount}</div>
              <div>Roles: {plan.roleCount}</div>
            </div>

            {blocked && (
              <p className="mt-3 text-sm text-red-300">
                Generation is blocked — resolve every ERROR finding above before this Blueprint can be compiled.
              </p>
            )}

            {!canManageDemoEnvironment && (
              <p className="mt-3 text-sm text-amber-300">
                Generating and resetting the demo environment is restricted to Admin accounts. You can still analyze
                and preview workbooks.
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={!canManageDemoEnvironment || blocked || isGenerating}
                className="flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ShieldCheck size={15} />
                {isGenerating ? "Generating…" : "Generate demo environment"}
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={!canManageDemoEnvironment || isResetting}
                className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw size={15} />
                {isResetting ? "Resetting…" : "Reset demo environment"}
              </button>
            </div>

            {generateResult && (
              <p
                className={`mt-3 rounded-lg border px-3 py-2 text-sm ${
                  generateResult.ok
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                    : "border-red-500/40 bg-red-500/10 text-red-300"
                }`}
              >
                {generateResult.ok
                  ? `Generated organization "${generateResult.organizationId}" in the isolated demo database.`
                  : generateResult.error}
              </p>
            )}
            {resetMessage && <p className="mt-2 text-sm text-slate-400">{resetMessage}</p>}
          </GlassCard>
        </>
      )}
    </div>
  );
}
