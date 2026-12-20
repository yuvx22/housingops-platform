"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { Search } from "lucide-react";

import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import {
  issueAssignedTeams,
  issueCategories,
  issueLocations,
  issuePriorities,
  issueStatuses,
  type HousingIssue,
  type IssueAssignedTeam,
  type IssueCategory,
  type IssuePriority,
  type IssueStatus,
} from "@/data/issues";

import IssueCard from "./IssueCard";
import IssueSummaryCard from "./IssueSummaryCard";
import IssueTable from "./IssueTable";

type IssuesWorkspaceProps = {
  issues: HousingIssue[];
};

type StatusFilter = "All statuses" | IssueStatus;
type PriorityFilter = "All priorities" | IssuePriority;
type CategoryFilter = "All categories" | IssueCategory;
type LocationFilter = "All locations" | string;
type AssignedTeamFilter = "All teams" | IssueAssignedTeam;
type MoveInBlockerFilter = "All blockers" | "Blockers only" | "Non-blockers";
type SortOption = "Newest" | "Oldest" | "Priority" | "Due date" | "Severity";
type ViewMode = "cards" | "table";

const numberFormatter = new Intl.NumberFormat("en-US");

const statusOptions: StatusFilter[] = ["All statuses", ...issueStatuses];
const priorityOptions: PriorityFilter[] = ["All priorities", ...issuePriorities];
const categoryOptions: CategoryFilter[] = ["All categories", ...issueCategories];
const locationOptions: LocationFilter[] = ["All locations", ...issueLocations];
const assignedTeamOptions: AssignedTeamFilter[] = [
  "All teams",
  ...issueAssignedTeams,
];
const blockerOptions: MoveInBlockerFilter[] = [
  "All blockers",
  "Blockers only",
  "Non-blockers",
];
const sortOptions: SortOption[] = [
  "Newest",
  "Oldest",
  "Priority",
  "Due date",
  "Severity",
];

const priorityOrder: Record<IssuePriority, number> = {
  Low: 1,
  Medium: 2,
  High: 3,
  Urgent: 4,
};

function getDateValue(date: string) {
  return new Date(`${date}T00:00:00`).getTime();
}

export default function IssuesWorkspace({ issues }: IssuesWorkspaceProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("All statuses");
  const [priorityFilter, setPriorityFilter] =
    useState<PriorityFilter>("All priorities");
  const [categoryFilter, setCategoryFilter] =
    useState<CategoryFilter>("All categories");
  const [locationFilter, setLocationFilter] =
    useState<LocationFilter>("All locations");
  const [assignedTeamFilter, setAssignedTeamFilter] =
    useState<AssignedTeamFilter>("All teams");
  const [moveInBlockerFilter, setMoveInBlockerFilter] =
    useState<MoveInBlockerFilter>("All blockers");
  const [sortOption, setSortOption] = useState<SortOption>("Newest");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");

  function resetFilters() {
    setSearchQuery("");
    setStatusFilter("All statuses");
    setPriorityFilter("All priorities");
    setCategoryFilter("All categories");
    setLocationFilter("All locations");
    setAssignedTeamFilter("All teams");
    setMoveInBlockerFilter("All blockers");
    setSortOption("Newest");
  }

  const filteredIssues = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return issues.filter((issue) => {
      const matchesSearch =
        normalizedSearch.length === 0 ||
        [
          issue.unitIdentifier,
          issue.buildingName,
          issue.category,
          issue.title,
          issue.id,
        ].some((value) => value.toLowerCase().includes(normalizedSearch));
      const matchesStatus =
        statusFilter === "All statuses" || issue.status === statusFilter;
      const matchesPriority =
        priorityFilter === "All priorities" ||
        issue.priority === priorityFilter;
      const matchesCategory =
        categoryFilter === "All categories" ||
        issue.category === categoryFilter;
      const matchesLocation =
        locationFilter === "All locations" || issue.location === locationFilter;
      const matchesAssignedTeam =
        assignedTeamFilter === "All teams" ||
        issue.assignedTeam === assignedTeamFilter;
      const matchesBlocker =
        moveInBlockerFilter === "All blockers" ||
        (moveInBlockerFilter === "Blockers only" && issue.moveInBlocker) ||
        (moveInBlockerFilter === "Non-blockers" && !issue.moveInBlocker);

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPriority &&
        matchesCategory &&
        matchesLocation &&
        matchesAssignedTeam &&
        matchesBlocker
      );
    });
  }, [
    assignedTeamFilter,
    categoryFilter,
    issues,
    locationFilter,
    moveInBlockerFilter,
    priorityFilter,
    searchQuery,
    statusFilter,
  ]);

  const sortedIssues = useMemo(() => {
    return [...filteredIssues].sort((firstIssue, secondIssue) => {
      if (sortOption === "Oldest") {
        return (
          getDateValue(firstIssue.createdDate) -
          getDateValue(secondIssue.createdDate)
        );
      }

      if (sortOption === "Priority") {
        return (
          priorityOrder[secondIssue.priority] -
          priorityOrder[firstIssue.priority]
        );
      }

      if (sortOption === "Due date") {
        return getDateValue(firstIssue.dueDate) - getDateValue(secondIssue.dueDate);
      }

      if (sortOption === "Severity") {
        return secondIssue.severity - firstIssue.severity;
      }

      return (
        getDateValue(secondIssue.createdDate) -
        getDateValue(firstIssue.createdDate)
      );
    });
  }, [filteredIssues, sortOption]);

  const summary = useMemo(() => {
    const openIssues = issues.filter((issue) => issue.status !== "Resolved");
    const urgentIssues = openIssues.filter(
      (issue) => issue.priority === "Urgent",
    );
    const overdueIssues = openIssues.filter(
      (issue) => getDateValue(issue.dueDate) < getDateValue("2026-07-10"),
    );
    const blockers = openIssues.filter((issue) => issue.moveInBlocker);

    return {
      openIssues: openIssues.length,
      urgentIssues: urgentIssues.length,
      overdueIssues: overdueIssues.length,
      blockers: blockers.length,
    };
  }, [issues]);

  return (
    <div className="space-y-6">
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <IssueSummaryCard
          label="Open Issues"
          value={numberFormatter.format(summary.openIssues)}
          helper="Not yet resolved"
        />
        <IssueSummaryCard
          label="Urgent Issues"
          value={numberFormatter.format(summary.urgentIssues)}
          helper="Highest priority open items"
        />
        <IssueSummaryCard
          label="Overdue Issues"
          value={numberFormatter.format(summary.overdueIssues)}
          helper="Due before July 10, 2026"
        />
        <IssueSummaryCard
          label="Move-In Blockers"
          value={numberFormatter.format(summary.blockers)}
          helper="Blocking readiness approval"
        />
      </section>

      <GlassCard glow="none" interactive={false} padding="p-5">
        <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr_1fr]">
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
                placeholder="Search unit, building, category, or issue title"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500"
              />
            </div>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Status</span>
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as StatusFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {statusOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Priority
            </span>
            <select
              value={priorityFilter}
              onChange={(event) =>
                setPriorityFilter(event.target.value as PriorityFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {priorityOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Category
            </span>
            <select
              value={categoryFilter}
              onChange={(event) =>
                setCategoryFilter(event.target.value as CategoryFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {categoryOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Location
            </span>
            <select
              value={locationFilter}
              onChange={(event) =>
                setLocationFilter(event.target.value as LocationFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {locationOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Assigned team
            </span>
            <select
              value={assignedTeamFilter}
              onChange={(event) =>
                setAssignedTeamFilter(event.target.value as AssignedTeamFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {assignedTeamOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Move-in blocker
            </span>
            <select
              value={moveInBlockerFilter}
              onChange={(event) =>
                setMoveInBlockerFilter(
                  event.target.value as MoveInBlockerFilter,
                )
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {blockerOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Sort by</span>
            <select
              value={sortOption}
              onChange={(event) =>
                setSortOption(event.target.value as SortOption)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {sortOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <div>
            <span className="text-sm font-medium text-slate-300">View</span>
            <div className="mt-2 grid grid-cols-2 rounded-lg border border-slate-700 bg-slate-950 p-1">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                  viewMode === "cards"
                    ? "bg-cyan-500 text-slate-950"
                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                }`}
              >
                Card view
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                  viewMode === "table"
                    ? "bg-cyan-500 text-slate-950"
                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                }`}
              >
                Table view
              </button>
            </div>
          </div>
        </div>
      </GlassCard>

      <MotionSection
        padding="p-6"
        eyebrow="Filtered Queue"
        title={`${numberFormatter.format(sortedIssues.length)} matching issues`}
        helper={`Sorted by ${sortOption.toLowerCase()}`}
      >
        {sortedIssues.length === 0 ? (
          <EmptyState
            title="No issues found"
            description="No issue records match the current search and filters. Reset the queue or log a new mock issue from verified inventory."
            actions={
              <>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
                >
                  Reset filters
                </button>
                <Link
                  href="/issues/new"
                  className="rounded-lg bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  Log issue
                </Link>
              </>
            }
          />
        ) : viewMode === "cards" ? (
          <div className="grid gap-5 xl:grid-cols-2">
            {sortedIssues.map((issue, index) => (
              <IssueCard key={issue.id} issue={issue} delay={Math.min(index, 8) * 0.03} />
            ))}
          </div>
        ) : (
          <IssueTable issues={sortedIssues} />
        )}
      </MotionSection>
    </div>
  );
}
