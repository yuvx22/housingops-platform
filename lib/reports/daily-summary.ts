import { getBuildingReadinessSummary } from "@/data/units";
import { getOperationalClock } from "@/lib/clock";
import { getHousingIssues } from "@/lib/queries/issues";
import { getInspectionRecords } from "@/lib/queries/inspections";
import { getHousingTasks } from "@/lib/queries/tasks";
import {
  getBuildingReadinessBoard,
  getEnrichedBuildingUnits,
  getEnrichedUnitBuildings,
  getPortfolioReadinessTotals,
} from "@/lib/queries/units";

function getDateValue(date: string) {
  return new Date(`${date}T00:00:00`).getTime();
}

export function getDailyReadinessSummary(date: string = getOperationalClock("legacy").today()) {
  const unitBuildings = getEnrichedUnitBuildings();
  const allUnits = unitBuildings.flatMap((building) => getEnrichedBuildingUnits(building));
  const readinessSummary = getBuildingReadinessSummary(allUnits);
  const totalPhysicalUnits = unitBuildings.reduce((total, building) => total + building.totalUnits, 0);
  const readyOrProvisional =
    readinessSummary.statusCounts.Ready + readinessSummary.statusCounts["Provisionally Ready"];
  const readinessPercent =
    totalPhysicalUnits === 0 ? 0 : Math.round((readyOrProvisional / totalPhysicalUnits) * 100);

  const issues = getHousingIssues();
  const tasks = getHousingTasks();
  const inspections = getInspectionRecords();

  const openIssues = issues.filter((issue) => issue.status !== "Resolved");
  const overdueIssues = openIssues.filter((issue) => getDateValue(issue.dueDate) < getDateValue(date));
  const urgentIssues = openIssues.filter((issue) => issue.priority === "Urgent");
  const blockerIssues = openIssues.filter((issue) => issue.moveInBlocker);

  const activeTasks = tasks.filter((task) => task.status !== "Completed");
  const tasksDueToday = activeTasks.filter((task) => task.dueDate === date);
  const tasksOverdue = activeTasks.filter((task) => getDateValue(task.dueDate) < getDateValue(date));

  const inspectionsScheduledToday = inspections.filter((inspection) => inspection.scheduledDate === date);
  const inspectionsCompletedToday = inspections.filter(
    (inspection) => inspection.status === "Completed" && inspection.lastUpdated.slice(0, 10) === date,
  );

  const readinessBoard = getBuildingReadinessBoard();
  const portfolioTotals = getPortfolioReadinessTotals(readinessBoard);
  const topRiskBuildings = [...readinessBoard]
    .sort((first, second) => second.riskScore - first.riskScore)
    .slice(0, 5)
    .map((entry) => ({
      buildingId: entry.building.id,
      buildingName: entry.building.name,
      riskScore: entry.riskScore,
      blockerCount: entry.summary.blockerCount,
      openIssueCount: entry.summary.openIssueCount,
    }));

  return {
    date,
    generatedAt: new Date().toISOString(),
    readinessPercent,
    totalBuildings: unitBuildings.length,
    totalPhysicalUnits,
    openIssueCount: openIssues.length,
    activeTaskCount: activeTasks.length,
    overdueIssueCount: overdueIssues.length,
    urgentIssueCount: urgentIssues.length,
    blockerIssueCount: blockerIssues.length,
    inspectionsScheduledToday,
    inspectionsCompletedToday,
    tasksDueToday,
    tasksOverdue,
    overdueIssues,
    urgentIssues,
    topRiskBuildings,
    readinessBoard,
    portfolioTotals,
  };
}

export type DailyReadinessSummary = ReturnType<typeof getDailyReadinessSummary>;
