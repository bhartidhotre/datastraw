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

## Assessment Section 8 — Design Decisions and Approach

### 1. How are employees, pods, brands, and processes connected?

In Datastraw, an employee can belong to one pod, and a pod can have a team lead. Each brand can have multiple processes.

Employees are assigned to these processes as primary or backup resources. One employee can also be assigned to multiple processes.

This structure helps us understand which team an employee belongs to, which brand they work for, and which processes they are responsible for.

### 2. How does the system generate a monthly roster?

When generating a roster, the system checks each working day and the processes that need coverage.

It considers employees assigned to those processes and checks their availability. It excludes employees who are inactive, on weekly offs, on approved leave or comp-off, or unavailable because of a holiday.

It also ensures that the same employee is not assigned to multiple processes on the same day.

The system tries to balance the workload and checks whether each process has the required number of employees. If there aren't enough available employees, it records a staffing gap.

### 3. How does the system handle single-resource and multiple-resource requirements?

Not every process needs the same number of employees.

Some processes need only one employee, while others may need two or more employees.

In Datastraw, the minimum staffing requirement can be configured for each working day. Based on this requirement, the roster generator assigns available employees.

The same generation logic handles both single-resource and multiple-resource requirements.

### 4. What happens if an employee is responsible for all processes of a brand but is unavailable on a working day?

The system first checks the employee's availability. If the employee is on leave or otherwise unavailable, they are not assigned for that day.

It then checks whether another assigned employee or backup resource is available. If the required coverage still cannot be achieved, the system records a staffing gap.

This prevents the system from showing a completed roster when the required staffing is actually missing.

### 5. How does the system handle conflicting requirements or insufficient staffing?

The system checks whether an employee is eligible and available before assigning them.

If a conflict is found, the roster entry is marked with a conflict status and a reason. The system also identifies staffing gaps.

Managers can manually reassign employees or fill gaps, but the system validates those changes before saving them.

This helps identify problems instead of silently making incorrect assignments.

### 6. Which tasks are automated, and which remain under manager control?

I automated repetitive tasks such as roster generation, employee availability checks, conflict detection, and staffing gap calculation.

However, important decisions remain under manager control.

Managers can configure staffing requirements, approve leave, choose when to regenerate a roster, fill staffing gaps, and make manual changes.

I followed this approach because roster generation can be automated, but managers should still have control over important workforce decisions.

### 7. What would change if the number of employees and brands doubled?

The current data model supports adding more employees, brands, pods, and processes without changing the basic relationships.

However, if the system grows significantly, I would focus on performance improvements.

I would optimize database queries, add pagination where required, review indexes, and process larger roster-generation tasks in the background.

I would also perform load testing to understand how the system behaves with more data. Large-scale performance has not yet been tested.

### 8. What would be improved with one additional week of development?

If I had one additional week, I would first focus on authentication and role-based access so that managers and employees have different permissions.

After that, I would improve automated testing, performance, and accessibility.

I would also work on better backup and recovery procedures.

Once the core functionality is stable, I would like to add AI-based explanations for roster conflicts. AI could help managers understand why a conflict occurred, while actual roster validation would continue to be handled by the existing deterministic logic.

## Submission status

- **Approach note:** [APPROACH.md](./APPROACH.md)
- **Demo video:** not recorded or linked.
- **Public deployment URL:** not available.
- **Authentication:** not implemented; this is a deployment blocker.
