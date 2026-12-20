"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { Search } from "lucide-react";

import {
  checkoutHandoffStatuses,
  checkoutKeyStatuses,
  checkoutReviewStatuses,
  checkoutStatuses,
  type CheckoutHandoffStatus,
  type CheckoutKeyStatus,
  type CheckoutReviewStatus,
  type CheckoutStatus,
  type HousingCheckout,
} from "@/data/checkout";
import EmptyState from "@/components/ui/EmptyState";
import GlassCard from "@/components/ui/GlassCard";
import MotionSection from "@/components/ui/MotionSection";

import CheckoutCard from "./CheckoutCard";
import CheckoutSummaryCard from "./CheckoutSummaryCard";
import CheckoutTable from "./CheckoutTable";

type CheckoutWorkspaceProps = {
  checkouts: HousingCheckout[];
  locations: string[];
};

type StatusFilter = "All statuses" | CheckoutStatus;
type ReviewFilter = "All RA reviews" | CheckoutReviewStatus;
type KeyFilter = "All key statuses" | CheckoutKeyStatus;
type HandoffFilter = "All handoff statuses" | CheckoutHandoffStatus;
type LocationFilter = "All locations" | string;
type FindingsFilter = "All findings" | "Trash present" | "Damage noted" | "Furniture concern" | "No findings";
type SortOption = "Newest" | "Oldest" | "Status" | "Unit";
type ViewMode = "cards" | "table";

const numberFormatter = new Intl.NumberFormat("en-US");

const statusOptions: StatusFilter[] = ["All statuses", ...checkoutStatuses];
const reviewOptions: ReviewFilter[] = ["All RA reviews", ...checkoutReviewStatuses];
const keyOptions: KeyFilter[] = ["All key statuses", ...checkoutKeyStatuses];
const handoffOptions: HandoffFilter[] = ["All handoff statuses", ...checkoutHandoffStatuses];
const findingsOptions: FindingsFilter[] = [
  "All findings",
  "Trash present",
  "Damage noted",
  "Furniture concern",
  "No findings",
];
const sortOptions: SortOption[] = ["Newest", "Oldest", "Status", "Unit"];

function getDateValue(date: string) {
  return new Date(`${date}T00:00:00`).getTime();
}

export default function CheckoutWorkspace({ checkouts, locations }: CheckoutWorkspaceProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All statuses");
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("All RA reviews");
  const [keyFilter, setKeyFilter] = useState<KeyFilter>("All key statuses");
  const [handoffFilter, setHandoffFilter] = useState<HandoffFilter>("All handoff statuses");
  const [locationFilter, setLocationFilter] = useState<LocationFilter>("All locations");
  const [findingsFilter, setFindingsFilter] = useState<FindingsFilter>("All findings");
  const [sortOption, setSortOption] = useState<SortOption>("Newest");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");

  const locationOptions: LocationFilter[] = useMemo(() => ["All locations", ...locations], [locations]);

  function resetFilters() {
    setSearchQuery("");
    setStatusFilter("All statuses");
    setReviewFilter("All RA reviews");
    setKeyFilter("All key statuses");
    setHandoffFilter("All handoff statuses");
    setLocationFilter("All locations");
    setFindingsFilter("All findings");
    setSortOption("Newest");
  }

  const filteredCheckouts = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return checkouts.filter((checkout) => {
      const matchesSearch =
        normalizedSearch.length === 0 ||
        [
          checkout.unitIdentifier,
          checkout.buildingName,
          checkout.location,
          checkout.roomOrSpace,
          checkout.id,
        ].some((value) => value.toLowerCase().includes(normalizedSearch));
      const matchesStatus = statusFilter === "All statuses" || checkout.status === statusFilter;
      const matchesReview = reviewFilter === "All RA reviews" || checkout.raReviewStatus === reviewFilter;
      const matchesKey = keyFilter === "All key statuses" || checkout.keyStatus === keyFilter;
      const matchesHandoff =
        handoffFilter === "All handoff statuses" || checkout.inspectionHandoffStatus === handoffFilter;
      const matchesLocation = locationFilter === "All locations" || checkout.location === locationFilter;
      const matchesFindings =
        findingsFilter === "All findings" ||
        (findingsFilter === "Trash present" && checkout.trashPresent) ||
        (findingsFilter === "Damage noted" && checkout.damageNoted) ||
        (findingsFilter === "Furniture concern" && checkout.furnitureConcern) ||
        (findingsFilter === "No findings" &&
          !checkout.trashPresent &&
          !checkout.damageNoted &&
          !checkout.furnitureConcern);

      return (
        matchesSearch &&
        matchesStatus &&
        matchesReview &&
        matchesKey &&
        matchesHandoff &&
        matchesLocation &&
        matchesFindings
      );
    });
  }, [
    checkouts,
    findingsFilter,
    handoffFilter,
    keyFilter,
    locationFilter,
    reviewFilter,
    searchQuery,
    statusFilter,
  ]);

  const sortedCheckouts = useMemo(() => {
    return [...filteredCheckouts].sort((first, second) => {
      if (sortOption === "Oldest") {
        return getDateValue(first.checkoutDate) - getDateValue(second.checkoutDate);
      }

      if (sortOption === "Status") {
        return checkoutStatuses.indexOf(first.status) - checkoutStatuses.indexOf(second.status);
      }

      if (sortOption === "Unit") {
        return first.unitIdentifier.localeCompare(second.unitIdentifier, "en", { numeric: true });
      }

      return getDateValue(second.checkoutDate) - getDateValue(first.checkoutDate);
    });
  }, [filteredCheckouts, sortOption]);

  const summary = useMemo(() => {
    const pending = checkouts.filter((checkout) => checkout.status === "Pending").length;
    const completed = checkouts.filter((checkout) => checkout.status === "Completed").length;
    const improper = checkouts.filter((checkout) => checkout.status === "Improper Checkout").length;
    const damageOrTrash = checkouts.filter(
      (checkout) => checkout.damageNoted || checkout.trashPresent,
    ).length;
    const readyForInspection = checkouts.filter(
      (checkout) => checkout.status === "Ready for Inspection",
    ).length;

    return { pending, completed, improper, damageOrTrash, readyForInspection };
  }, [checkouts]);

  return (
    <div className="space-y-6">
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
        <CheckoutSummaryCard
          label="Pending Checkouts"
          value={numberFormatter.format(summary.pending)}
          helper="Not yet started"
        />
        <CheckoutSummaryCard
          label="Completed Checkouts"
          value={numberFormatter.format(summary.completed)}
          helper="Fully processed"
        />
        <CheckoutSummaryCard
          label="Improper Checkouts"
          value={numberFormatter.format(summary.improper)}
          helper="Flagged for follow-up"
        />
        <CheckoutSummaryCard
          label="Damage / Trash Findings"
          value={numberFormatter.format(summary.damageOrTrash)}
          helper="Units with condition findings"
        />
        <CheckoutSummaryCard
          label="Ready for Inspection"
          value={numberFormatter.format(summary.readyForInspection)}
          helper="Handed off to inspection queue"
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
                placeholder="Search unit, building, or location"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500"
              />
            </div>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Status</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {statusOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Location</span>
            <select
              value={locationFilter}
              onChange={(event) => setLocationFilter(event.target.value as LocationFilter)}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {locationOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-4">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">RA review</span>
            <select
              value={reviewFilter}
              onChange={(event) => setReviewFilter(event.target.value as ReviewFilter)}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {reviewOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Key / access</span>
            <select
              value={keyFilter}
              onChange={(event) => setKeyFilter(event.target.value as KeyFilter)}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {keyOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Inspection handoff</span>
            <select
              value={handoffFilter}
              onChange={(event) => setHandoffFilter(event.target.value as HandoffFilter)}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {handoffOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Findings / issue type</span>
            <select
              value={findingsFilter}
              onChange={(event) => setFindingsFilter(event.target.value as FindingsFilter)}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {findingsOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Sort by</span>
            <select
              value={sortOption}
              onChange={(event) => setSortOption(event.target.value as SortOption)}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            >
              {sortOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>

          <div className="lg:col-span-2">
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
        title={`${numberFormatter.format(sortedCheckouts.length)} matching checkouts`}
        helper={`Sorted by ${sortOption.toLowerCase()}`}
      >
        {sortedCheckouts.length === 0 ? (
          <EmptyState
            title="No checkouts found"
            description="No checkout records match the current search and filters. Reset the queue or record a new checkout from verified inventory."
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
                  href="/checkout/new"
                  className="rounded-lg bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  Record checkout
                </Link>
              </>
            }
          />
        ) : viewMode === "cards" ? (
          <div className="grid gap-5 xl:grid-cols-2">
            {sortedCheckouts.map((checkout, index) => (
              <CheckoutCard key={checkout.id} checkout={checkout} delay={Math.min(index, 8) * 0.03} />
            ))}
          </div>
        ) : (
          <CheckoutTable checkouts={sortedCheckouts} />
        )}
      </MotionSection>
    </div>
  );
}
