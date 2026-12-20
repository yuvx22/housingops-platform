# External Uptime & Health Monitoring — Batch 17 Stage B

**Date:** 2026-08-22
**Branch:** `docs/phase-1-closeout-stage-b`

Covers Stage B item **17.5 (External Uptime Monitoring)**: proving HousingOps has real external monitoring of the live health endpoint, with alerting to the founder, independent of Render's own internal instance management.

## Provenance

- **AI-agent verified** — the `/api/health` implementation/middleware review, the live health-endpoint checks, and the research into Render's own capabilities vs. UptimeRobot's terms, all performed and directly observed by an AI agent this cycle.
- **Founder verified** — creation of the UptimeRobot account, monitor, and alert contact, and the successful test-notification email, all performed by the founder in their own UptimeRobot dashboard/inbox, outside AI-agent access.

No account details, email addresses, monitor/account IDs, or screenshots are recorded here — only the facts needed to evidence that monitoring exists and works.

## 1. Why external monitoring is needed (AI-agent verified)

Render's own `healthCheckPath: /api/health` (`render.yaml`) is an **internal** mechanism only — Render uses it to gate zero-downtime deploys and to restart an unresponsive instance. Checked directly against Render's official health-check documentation: it does not describe general external downtime alerting to the service owner. Render's separate notification system covers platform-wide incidents and the owner's own deploy/restart events, not a continuously-alerting external synthetic monitor. This confirms a third-party external monitor is the correct approach, matching the master transfer document's stated preference.

## 2. `/api/health` — target endpoint (AI-agent verified)

`app/api/health/route.ts`: unauthenticated by design (`proxy.ts` explicitly allowlists it in `PUBLIC_API_ROUTES`), runs a real SQLite round-trip (`select 1` plus a `LIMIT 1` query against `users` for a `seeded` boolean), and returns:

- Healthy: HTTP 200, `{"status":"ok","database":"ok","seeded":true|false}`
- Unhealthy: HTTP 503, `{"status":"error","database":"unreachable"}` — the underlying error is logged server-side only, never returned to the client.

No secrets, environment values, stack traces, or user data appear in the response or headers.

**Live verification (2026-08-22):** 4 consecutive `GET https://housingops-app.onrender.com/api/health` requests all returned `200 {"status":"ok","database":"ok","seeded":true}`, latency 138ms–322ms, fully consistent. A `HEAD` request also returned 200. Only generic Cloudflare/Render platform headers were present — nothing app-specific or sensitive. No production data was mutated; no other routes were called; no login occurred.

## 3. Monitoring provider (AI-agent verified research; founder verified setup)

**Provider chosen:** UptimeRobot, free plan — matching the master transfer document's stated preference.

**Why it's appropriate (researched directly against UptimeRobot's own current Terms of Service and Help Center, not third-party summaries):** commercial/business use is explicitly permitted on the free plan, no credit card is required to sign up, the check interval is a fixed 5 minutes, and email alerting is included by default. The monitor targets a public, unauthenticated endpoint, so no credentials or API keys are embedded in the monitor configuration.

**Founder-executed setup, reported back:**

- An HTTP(s) monitor was created targeting the production `/api/health` endpoint.
- Monitor status shows **Up**.
- Monitoring interval: **5 minutes**.
- Dashboard reported **100% uptime, 0 incidents** at time of verification.
- An email alert contact was configured and attached to the monitor.
- UptimeRobot's built-in **Test Notification** function was used and the test email was received successfully — confirming the alert channel works end-to-end **without** creating any real/intentional production outage.

## 4. Evidence checklist

| Requirement | Status | Provenance |
| --- | --- | --- |
| Monitor targets the correct production `/api/health` | Confirmed | Founder verified |
| Monitor receives successful responses (shows Up) | Confirmed | Founder verified |
| Alert destination configured | Confirmed (email) | Founder verified |
| No authentication credentials embedded in the monitor | Confirmed — endpoint is public by design | AI-agent verified |
| No sensitive response data exposed | Confirmed — response body/headers reviewed | AI-agent verified |
| Alert channel actually delivers | Confirmed via UptimeRobot's Test Notification, no real outage caused | Founder verified |

## 5. Result

**External uptime monitoring: COMPLETE.** A real external monitor independent of Render now checks the production health endpoint every 5 minutes and will alert the founder by email on downtime or an unhealthy response, verified end-to-end via a safe test notification rather than an intentional outage.
