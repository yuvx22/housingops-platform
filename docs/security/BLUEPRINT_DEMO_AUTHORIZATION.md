# Blueprint Lite Demo-Environment Authorization — Sprint 22 Closeout

## The gap

Sprint 22 shipped Blueprint Lite's preview page (`/administration/blueprint`)
gated by `canAccessAdministration`, the same permission used by the main
Administration page. That permission is granted to both **Supervisor** and
**Admin**. Analysis/preview never write anything, so that gate was
appropriate for them — but `generateDemoEnvironment` and
`resetDemoEnvironment` (the two Server Actions in `lib/actions/blueprint.ts`
that actually write to, or delete, the isolated demo database) used the
exact same check. That meant a Supervisor account, not just Admin, could
generate or reset the demo environment — broader access than intended for a
data-mutating action.

## The fix

`lib/blueprint/authorization.ts` (a plain module, not a Server Action file —
`"use server"` files may only export async Server Actions, and this needs
to be directly unit-testable) now exports two policy functions:

- **`canManageDemoEnvironment(roleKey)`** — returns true only for roles
  where `getRolePermissions(roleKey).canEditInventory` is true. In the
  current role matrix (`lib/auth/permissions.ts`) that is **Admin only** —
  Supervisor, RA, Operations, and Vendor Coordinator are all denied. This
  reuses the platform's existing, stricter, Admin-only permission
  (`canEditInventory`, already used to gate renaming/deactivating Buildings
  and UnitRooms) rather than inventing a new permission flag for what is
  explicitly a temporary boundary — a future HousingOps Platform Developer /
  Implementation Specialist role is expected to replace it.
- **`isDemoGenerationAllowedInThisEnvironment(env)`** — a production-safety
  gate, independent of who's asking. See below.

`lib/actions/blueprint.ts` now has two distinct auth gates:

- `requireAdministrationViewer()` (unchanged) — gates `analyzeBlueprintWorkbook`,
  which never writes.
- `requireDemoEnvironmentManager()` (new) — gates `generateDemoEnvironment`
  and `resetDemoEnvironment`, checking `canManageDemoEnvironment` instead of
  `canAccessAdministration`.

`components/administration/BlueprintPreview.tsx` receives a
`canManageDemoEnvironment` boolean computed server-side in
`app/administration/blueprint/page.tsx` and disables the Generate/Reset
buttons (with an explanatory note) for a signed-in Supervisor, rather than
letting them click a button that will always be rejected server-side. This
is a UX courtesy only — the actual security boundary is the server action
check above, verified independently of anything the client sends.

Proven with 11 unit tests in `lib/blueprint/__tests__/run.ts`
("Authorization: demo generation/reset is Admin-only" +
"Production-safety gate" sections): Admin passes, Supervisor/RA/Operations/
Vendor Coordinator/no-role all fail `canManageDemoEnvironment`.

## Production-safety gate

Auditing what happens if someone reaches `/administration/blueprint` on the
live Render deployment: `assertSafeDemoPath` (unchanged, still in place)
already guarantees the demo database can never be confused with or point at
`DATABASE_URL`, any `local.db`/`production.db` filename, or Render's
`/var/data` persistent-disk mount. But that alone doesn't mean demo
generation should be *reachable* in production at all — Render's container
filesystem outside `/var/data` is writable (not read-only), so absent any
other gate, an Admin visiting the live site could technically trigger a
write to an ephemeral file on that box. Not confused with real data, but
also not a capability that should be live by default on a production
deployment for what is explicitly internal/developer tooling.

`isDemoGenerationAllowedInThisEnvironment()` closes that: whenever
`NODE_ENV === "production"` (true on Render — see `render.yaml`), demo
generation and reset are refused unless `BLUEPRINT_DEMO_ENABLED=true` is
explicitly set. **This flag is not set anywhere as part of this closeout —
no Render environment variable was added or changed.** Outside production
(local dev, tests, CI), the gate is a no-op and generation works exactly as
before. Analysis/preview are unaffected in every environment, since they
never write.

If a founder later wants to enable demo generation on the live Render
service, that is a manual, explicit step in Render's own dashboard (adding
`BLUEPRINT_DEMO_ENABLED=true` to the service's environment) — deliberately
left undone here, and out of scope for this closeout to decide.

## Migration safety (`0004_last_oracle.sql`)

Re-verified as part of this closeout, beyond the original Sprint 22 report:
the migration was applied to an actual **copy** of the live-shaped
`db/local.db` (not just a fresh empty database). Every pre-existing table's
row count was identical before and after (`organizations: 1`,
`buildings: 31`, `unit_rooms: 1496`, `spaces: 2805`, `users: 5`,
`issues: 50`, `tasks: 18`, `inspections: 75`), and the migration only
`CREATE TABLE`d 5 new, empty tables — no `ALTER`/`DROP`/`UPDATE`/`DELETE`
statement appears anywhere in it. Safe for Render to apply the next time it
deploys this branch.
