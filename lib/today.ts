// Fixed anchor date, used ONLY as a client-component form default today
// (components/checkout/NewCheckoutForm.tsx, components/inspections/
// NewInspectionForm.tsx's initial date-picker value -- a freely-editable
// suggestion, not a decision). Phase 3A moved every server-side
// decision-making consumer (overdue/due-soon filters, the daily readiness
// summary, the dashboard) onto lib/clock.ts's OperationalClock instead --
// see docs/testing/TIME_DEPENDENCY_INVENTORY.md. This constant intentionally
// stays a static string rather than becoming clock-aware itself: it's read
// from a Client Component, which cannot call the (server-only,
// database-backed) OperationalClock directly. Migrating these two
// call sites is deferred, not forgotten -- see the inventory doc.
export const TODAY = "2026-07-10";
