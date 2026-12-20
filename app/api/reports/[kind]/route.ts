import { pdf, type DocumentProps } from "@react-pdf/renderer";
import { createElement, type ReactElement } from "react";

import { getCurrentUser } from "@/lib/auth/dal";
import {
  buildingReadinessReportToCsvRows,
  getBuildingReadinessReportData,
} from "@/lib/reports/building-readiness";
import { toCsv } from "@/lib/reports/csv";
import { getDailyReadinessSummary } from "@/lib/reports/daily-summary";
import {
  getInspectionSummaryReportData,
  inspectionSummaryReportToCsvRows,
} from "@/lib/reports/inspection-summary";
import { getInventoryAuditReportData, inventoryAuditReportToCsvRows } from "@/lib/reports/inventory-audit";
import BuildingReadinessDocument from "@/lib/reports/pdf/BuildingReadinessDocument";
import DailySummaryDocument from "@/lib/reports/pdf/DailySummaryDocument";
import InspectionSummaryDocument from "@/lib/reports/pdf/InspectionSummaryDocument";
import InventoryAuditDocument from "@/lib/reports/pdf/InventoryAuditDocument";

// DB-backed: must run per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ kind: string }> };

function csvResponse(rows: (string | number)[][], filename: string) {
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

async function pdfResponse(element: ReactElement, filename: string) {
  const blob = await pdf(element as ReactElement<DocumentProps>).toBlob();
  return new Response(blob, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

export async function GET(request: Request, { params }: RouteParams) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { kind } = await params;
  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "csv" ? "csv" : "pdf";

  switch (kind) {
    case "building-readiness": {
      const buildingId = url.searchParams.get("buildingId") ?? undefined;
      const data = getBuildingReadinessReportData(buildingId);
      return format === "csv"
        ? csvResponse(buildingReadinessReportToCsvRows(data), "building-readiness-report.csv")
        : pdfResponse(createElement(BuildingReadinessDocument, { data }), "building-readiness-report.pdf");
    }
    case "inventory-audit": {
      const data = getInventoryAuditReportData();
      return format === "csv"
        ? csvResponse(inventoryAuditReportToCsvRows(data), "inventory-audit-report.csv")
        : pdfResponse(createElement(InventoryAuditDocument, { data }), "inventory-audit-report.pdf");
    }
    case "inspection-summary": {
      const inspectionId = url.searchParams.get("inspectionId");
      if (!inspectionId) {
        return new Response("Missing inspectionId", { status: 400 });
      }
      const data = getInspectionSummaryReportData(inspectionId);
      if (!data) {
        return new Response("Inspection not found", { status: 404 });
      }
      return format === "csv"
        ? csvResponse(inspectionSummaryReportToCsvRows(data), `inspection-summary-${inspectionId}.csv`)
        : pdfResponse(
            createElement(InspectionSummaryDocument, { data }),
            `inspection-summary-${inspectionId}.pdf`,
          );
    }
    case "daily-summary": {
      const date = url.searchParams.get("date") ?? undefined;
      const data = getDailyReadinessSummary(date);
      return pdfResponse(
        createElement(DailySummaryDocument, { data }),
        `daily-readiness-summary-${data.date}.pdf`,
      );
    }
    default:
      return new Response("Unknown report kind", { status: 404 });
  }
}
