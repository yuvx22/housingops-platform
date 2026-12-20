"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { Search } from "lucide-react";

import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";
import {
  compareTaskPriority,
  getTodayOperationsSummary,
  taskLocations,
  taskPriorities,
  taskStaffMembers,
  taskStatuses,
  taskTypes,
  type HousingTask,
  type TaskPriority,
  type TaskStaffMember,
  type TaskStatus,
  type TaskType,
} from "@/data/tasks";

import TaskCard from "./TaskCard";
import TaskSummaryCard from "./TaskSummaryCard";
import TaskTable from "./TaskTable";
import TodayOperations from "./TodayOperations";

type TasksWorkspaceProps = {
  tasks: HousingTask[];
};

type StatusFilter = "All statuses" | TaskStatus;
type PriorityFilter = "All priorities" | TaskPriority;
type TypeFilter = "All task types" | TaskType;
type LocationFilter = "All locations" | string;
type StaffFilter = "All staff" | TaskStaffMember;
type DueDateFilter = "All due dates" | "Today" | "Overdue" | "Future";
type SortOption = "Priority" | "Due date" | "Newest" | "Oldest" | "Status";
type ViewMode = "cards" | "table";

const numberFormatter = new Intl.NumberFormat("en-US");
const today = "2026-07-10";

const statusOptions: StatusFilter[] = ["All statuses", ...taskStatuses];
const priorityOptions: PriorityFilter[] = ["All priorities", ...taskPriorities];
const typeOptions: TypeFilter[] = ["All task types", ...taskTypes];
const locationOptions: LocationFilter[] = ["All locations", ...taskLocations];
const staffOptions: StaffFilter[] = ["All staff", ...taskStaffMembers];
const dueDateOptions: DueDateFilter[] = [
  "All due dates",
  "Today",
  "Overdue",
  "Future",
];
const sortOptions: SortOption[] = [
  "Priority",
  "Due date",
  "Newest",
  "Oldest",
  "Status",
];

const statusOrder: Record<TaskStatus, number> = {
  Overdue: 0,
  Blocked: 1,
  Unassigned: 2,
  Assigned: 3,
  "In Progress": 4,
  Completed: 5,
};

function getDateValue(date: string) {
  return new Date(`${date}T00:00:00`).getTime();
}

export default function TasksWorkspace({ tasks }: TasksWorkspaceProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("All statuses");
  const [priorityFilter, setPriorityFilter] =
    useState<PriorityFilter>("All priorities");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("All task types");
  const [locationFilter, setLocationFilter] =
    useState<LocationFilter>("All locations");
  const [staffFilter, setStaffFilter] = useState<StaffFilter>("All staff");
  const [dueDateFilter, setDueDateFilter] =
    useState<DueDateFilter>("All due dates");
  const [sortOption, setSortOption] = useState<SortOption>("Priority");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");

  function resetFilters() {
    setSearchQuery("");
    setStatusFilter("All statuses");
    setPriorityFilter("All priorities");
    setTypeFilter("All task types");
    setLocationFilter("All locations");
    setStaffFilter("All staff");
    setDueDateFilter("All due dates");
    setSortOption("Priority");
  }

  const filteredTasks = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return tasks.filter((task) => {
      const matchesSearch =
        normalizedSearch.length === 0 ||
        [
          task.title,
          task.id,
          task.taskType,
          task.location,
          task.buildingName,
          task.unitIdentifier ?? "",
          task.assignedStaff,
          task.assignedTeam,
          task.relatedReference ?? "",
        ].some((value) => value.toLowerCase().includes(normalizedSearch));
      const matchesStatus =
        statusFilter === "All statuses" || task.status === statusFilter;
      const matchesPriority =
        priorityFilter === "All priorities" ||
        task.priority === priorityFilter;
      const matchesType =
        typeFilter === "All task types" || task.taskType === typeFilter;
      const matchesLocation =
        locationFilter === "All locations" || task.location === locationFilter;
      const matchesStaff =
        staffFilter === "All staff" || task.assignedStaff === staffFilter;
      const matchesDueDate =
        dueDateFilter === "All due dates" ||
        (dueDateFilter === "Today" && task.dueDate === today) ||
        (dueDateFilter === "Overdue" &&
          task.dueDate < today &&
          task.status !== "Completed") ||
        (dueDateFilter === "Future" && task.dueDate > today);

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPriority &&
        matchesType &&
        matchesLocation &&
        matchesStaff &&
        matchesDueDate
      );
    });
  }, [
    dueDateFilter,
    locationFilter,
    priorityFilter,
    searchQuery,
    staffFilter,
    statusFilter,
    tasks,
    typeFilter,
  ]);

  const sortedTasks = useMemo(() => {
    return [...filteredTasks].sort((firstTask, secondTask) => {
      if (sortOption === "Due date") {
        return getDateValue(firstTask.dueDate) - getDateValue(secondTask.dueDate);
      }

      if (sortOption === "Newest") {
        return (
          getDateValue(secondTask.createdDate) -
          getDateValue(firstTask.createdDate)
        );
      }

      if (sortOption === "Oldest") {
        return (
          getDateValue(firstTask.createdDate) -
          getDateValue(secondTask.createdDate)
        );
      }

      if (sortOption === "Status") {
        return statusOrder[firstTask.status] - statusOrder[secondTask.status];
      }

      return compareTaskPriority(firstTask, secondTask);
    });
  }, [filteredTasks, sortOption]);

  const summary = useMemo(() => {
    const openTasks = tasks.filter((task) => task.status !== "Completed");

    return {
      openTasks: openTasks.length,
      unassignedTasks: tasks.filter((task) => task.status === "Unassigned").length,
      inProgressTasks: tasks.filter((task) => task.status === "In Progress").length,
      overdueTasks: tasks.filter(
        (task) =>
          task.status === "Overdue" ||
          (task.dueDate < today && task.status !== "Completed"),
      ).length,
      completedToday: tasks.filter(
        (task) => task.status === "Completed" && task.dueDate === today,
      ).length,
    };
  }, [tasks]);

  const todaySummary = useMemo(() => getTodayOperationsSummary(tasks), [tasks]);

  return (
    <div className="space-y-6">
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
        <TaskSummaryCard
          label="Open Tasks"
          value={numberFormatter.format(summary.openTasks)}
          helper="Not completed"
        />
        <TaskSummaryCard
          label="Unassigned"
          value={numberFormatter.format(summary.unassignedTasks)}
          helper="Need an owner"
        />
        <TaskSummaryCard
          label="In Progress"
          value={numberFormatter.format(summary.inProgressTasks)}
          helper="Currently underway"
        />
        <TaskSummaryCard
          label="Overdue"
          value={numberFormatter.format(summary.overdueTasks)}
          helper="Past due date"
        />
        <TaskSummaryCard
          label="Completed Today"
          value={numberFormatter.format(summary.completedToday)}
          helper="Closed on July 10"
        />
      </section>

      <TodayOperations summary={todaySummary} />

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
                placeholder="Search task, unit, building, staff, team, or reference"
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

        <div className="mt-4 grid gap-4 lg:grid-cols-4">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Task type
            </span>
            <select
              value={typeFilter}
              onChange={(event) =>
                setTypeFilter(event.target.value as TypeFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {typeOptions.map((option) => (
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
              Assigned staff
            </span>
            <select
              value={staffFilter}
              onChange={(event) =>
                setStaffFilter(event.target.value as StaffFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {staffOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Due date
            </span>
            <select
              value={dueDateFilter}
              onChange={(event) =>
                setDueDateFilter(event.target.value as DueDateFilter)
              }
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {dueDateOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr]">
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
        title={`${numberFormatter.format(sortedTasks.length)} matching tasks`}
        helper={`Sorted by ${sortOption.toLowerCase()}`}
      >
        {sortedTasks.length === 0 ? (
          <EmptyState
            title="No tasks found"
            description="No task records match the current search and filters. Reset the queue or create a new mock task tied to verified inventory."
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
                  href="/tasks/new"
                  className="rounded-lg bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  Create task
                </Link>
              </>
            }
          />
        ) : viewMode === "cards" ? (
          <div className="grid gap-5 xl:grid-cols-2">
            {sortedTasks.map((task, index) => (
              <TaskCard key={task.id} task={task} delay={Math.min(index, 8) * 0.03} />
            ))}
          </div>
        ) : (
          <TaskTable tasks={sortedTasks} />
        )}
      </MotionSection>
    </div>
  );
}
