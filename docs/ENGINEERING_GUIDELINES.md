# HousingOps Engineering Guidelines

## Product Purpose

HousingOps supports university housing operations and summer-turn management.

## Current MVP Areas

- Dashboard
- Checkout
- Inspections
- Units
- Issues
- Tasks
- Vendors
- Administration

## Tech Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- lucide-react
- Recharts

## Architecture Rules

- Use reusable components.
- Use `AppShell` and `PageHeader` on application pages.
- Keep server components by default.
- Only use `"use client"` when necessary.
- Do not duplicate navigation or layout code.

## Design Rules

- Maintain a dark slate interface with a cyan accent.
- Keep layouts responsive and mobile-friendly.
- Design as professional university operations software.
- Preserve accessible contrast and readable spacing.

## Code Quality Rules

- Use strict TypeScript.
- Avoid `any` unless justified.
- Run `npm run lint` and `npm run build` after major work.
- Do not add unnecessary dependencies.

## Product Rules

- Do not include resident personal data in the MVP.
- Do not add StarRez integration yet.
- Use mock data until the database phase.
- Preserve auditability and role-based access as future requirements.
