# Datastraw approach note

## Design

The application separates employee, pod, brand, process, assignment and
availability records. Assignments define who is authorized for each process;
process rules define operating weekdays and minimum staffing by day.

## Roster decisions

Monthly generation is deterministic. It filters candidates using active status,
assignment authorization, weekly offs, approved leave/comp-off, process
operating days and holiday policy. It avoids same-day double allocation and
spreads work across the month. When eligible staffing is insufficient, it
records a gap instead of inventing an allocation.

Managers retain control of exceptions. Revalidation is scoped to a selected
month or explicit leave dates, marks conflicts with reasons, and preserves
existing entries. Gap filling and reassignment use the same eligibility rules.

## Validation and known limits

Offline unit tests cover roster-scope validation, legacy conflict fields,
coverage-gap reasons, database target guards, fictional demo data and
referential-integrity deletion guards. The frontend is production-buildable.
Database-backed checks are restricted to `datastraw_test` and temporary records;
the demo seeder is separate and refuses a non-empty `datastraw_demo`.

Authentication, authorization, a public deployment, load testing and a recorded
demo remain outstanding. AI is not part of scheduling; any future AI use should
explain conflicts or suggest resolutions for human review, never bypass
deterministic eligibility checks.
