# Datastraw Smart Roster Management System

Datastraw is an assessment prototype for managing employees, operational pods,
brands, processes, availability and monthly coverage. The roster engine is
deterministic; managers remain responsible for resolving gaps and approving
manual changes.

**Deployment status: not production-ready.** The application has no
authentication or role enforcement, and no public deployment or demo video has
been prepared.

## Requirements

- Node.js 22.12 or newer
- npm
- MongoDB for local application data
- A separate, explicitly configured MongoDB database for the optional demo seed

## Local setup

1. Install backend dependencies:

   ```powershell
   cd server
   npm ci
   Copy-Item .env.example .env
   ```

2. Set `MONGO_URI` in `server/.env` to a local development database such as
   `datastraw_app`. The application refuses the reserved database names
   `datastraw` and `datastraw_test` in normal mode. Keep credentials out of
   source control.

3. Start the API:

   ```powershell
   npm run dev
   ```

   The API listens on port `5000` by default and exposes `/api/health`.
   `PORT` and `FRONTEND_URL` can be set in the environment.

4. Install and configure the frontend:

   ```powershell
   cd ../client
   npm ci
   Copy-Item .env.example .env.local
   ```

   Set `VITE_API_BASE_URL` to the backend API URL, then run:

   ```powershell
   npm run dev
   ```

   The local default is `http://localhost:5000/api`. For a production build,
   provide `VITE_API_BASE_URL` at build time and run `npm run build`.

## Safe test and demo databases

- `npm test` runs offline unit tests and does not connect to MongoDB.
- `npm run start:test` explicitly selects `TEST_MONGO_URI`; that URI must name
  exactly `datastraw_test`. Do not use this mode as the deployed application.
- Demo data is fictional. It contains 40 employees, 5 pods, 10 brands, 17
  processes, assignments, weekly availability, leave/comp-off, holidays, and
  sample roster entries and gaps for February 2099.
- Demo seeding uses only `DEMO_MONGO_URI`, which must name exactly
  `datastraw_demo`. The seeder verifies the connected database name and refuses
  to write if any collection already exists. It will not reset or overwrite an
  existing demo database. Leave `DEMO_MONGO_URI` unset until an administrator
  has explicitly approved a new, empty demo database.
- The destructive demo reset command is not part of setup or routine testing.

## Architecture

- **Frontend:** React and Vite single-page application in `client/src`.
- **API:** Express routes and controllers in `server/routes` and
  `server/controllers`.
- **Persistence:** Mongoose models in `server/models`.
- **Database isolation:** `server/config/databaseConfig.js` validates test and
  demo targets and prevents normal application mode from selecting
  `datastraw` or `datastraw_test`.
- **Roster flow:** deterministic monthly generation creates roster entries and
  coverage-gap records; scoped revalidation annotates conflicts and recalculates
  gaps without regenerating or deleting entries.

## Implemented features

- Employee search and active/inactive/pod filters; employee and pod management.
- Brand and process management, including operating days, per-day minimum
  staffing and holiday policy.
- Employee-to-process assignments with primary/backup types.
- Weekly offs, leave and comp-off requests, approvals, and company holidays.
- Monthly roster generation using active assignments, process operating days,
  weekly offs, approved leave/comp-off, holidays and minimum staffing.
- Coverage gaps with staffing counts and human-readable reasons.
- Manager and employee roster views, plus pod, brand and process filters.
- Validated manual reassignment and adding an authorized employee to a gap.
- Availability revalidation limited to an explicitly selected roster month for
  weekly-off changes or the leave/comp-off record’s date range.
- Dashboard statistics, persistent application settings, and in-app
  notifications.
- Conflict status and reason fields; invalid entries are retained and flagged
  rather than silently removed.

## Important limitations

- **No authentication, session management, or role-based authorization.** The
  UI's “Admin” label is not an authenticated identity. Do not expose this API
  publicly until access control is implemented.
- No production hosting configuration, public URL, monitoring, backup policy,
  or deployment pipeline is included.
- Availability changes only revalidate the explicitly selected month or
  applicable leave dates. Process-rule and assignment changes are not
  automatically propagated to existing rosters; managers should review and
  revalidate the affected month.
- Roster generation is synchronous and intended for assessment-sized datasets,
  not demonstrated high-volume operation.
- Employee, brand and process records with roster or assignment history are
  protected from physical deletion. Deactivate them instead.
- AI is not used to generate or change roster assignments.

## Assessment Section 8 — responses

These are concise answers to the eight assessment topics, based on the current
implementation.
1. **How are employees, pods, brands, processes and assignments related?**
   An employee belongs to at most one pod. A pod may reference an employee as
   its lead. A brand owns processes. Employee assignments connect an employee
   to a brand process and mark the employee primary or backup; one employee may
   hold multiple process assignments.

2. **How is a monthly roster generated and what constraints apply?**
   The engine visits operating dates and active processes, then considers active
   primary/backup assignments. It excludes inactive employees, weekly offs,
   approved leave/comp-off, closed holidays and non-operating days; it also
   prevents assigning one employee to multiple processes on the same date.
   Workload is balanced deterministically, and unmet minimum staffing becomes
   an explicit gap.

3. **How are single-resource and multi-resource processes handled?**
   The process stores a minimum staffing value for each operating weekday.
   A minimum of one represents single-resource coverage; larger values require
   multiple available employees. The same eligibility checks apply to both.

4. **What happens when an employee is unavailable for several assigned
   processes?**
   The employee is excluded on unavailable dates and cannot be double-booked.
   Each affected process is checked against its minimum staffing. Managers can
   use an authorized available backup or another assigned employee; uncovered
   demand remains a visible gap rather than an invalid allocation.

5. **How are conflicts and staffing shortages handled?**
   Revalidation marks entries `clear` or `conflict` with a reason, preserves the
   entry, and recalculates scoped gaps. Manual reassignment and gap filling
   validate employee status, process authorization, availability and duplicate
   allocation before writing.

6. **Which actions are automated and which remain human-controlled?**
   Generation, eligibility checks, conflict checks and gap counts are
   deterministic. Managers configure rules, approve leave, choose a revalidation
   scope, fill gaps and make validated manual reassignments. The system does not
   autonomously override a conflict.

7. **How would the system scale if the team and brand count doubled?**
   The data model supports adding more records without changing the domain
   relationships. Before larger production loads, generation and dashboard
   queries should be profiled, paginated or batched, indexed against measured
   query patterns, and moved to background jobs where needed. This scale has
   not been load-tested.

8. **What would be improved with another week of development?**
   Implement authentication and manager/employee authorization first; add
   automated tests for process-rule and assignment changes, deployment and
   backup runbooks, accessibility and performance checks, and a reviewed demo
   video. AI-assisted conflict explanations could be added later as
   read-only suggestions while deterministic validation remains authoritative.

## Submission status

- **Approach note:** [APPROACH.md](./APPROACH.md)
- **Demo video:** not recorded or linked.
- **Public deployment URL:** not available.
- **Authentication:** not implemented; this is a deployment blocker.
