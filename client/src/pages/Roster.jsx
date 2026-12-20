
import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Users,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  WandSparkles,
  Search,
  UserRound,
  CalendarCheck,
  ArrowRightLeft
} from "lucide-react";
import API_BASE_URL from "../config/api";

const API = API_BASE_URL;

const currentMonth = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

const formatDate = value => {
  if (!value) return "—";

  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

const getWeekday = value => {
  if (!value) return "";

  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    weekday: "short"
  });
};

const loadRosterSupportingData = async () => {
  const [employeeResponse, assignmentResponse, podResponse, brandResponse] =
    await Promise.all([
      fetch(`${API}/employees`),
      fetch(`${API}/assignments`),
      fetch(`${API}/pods`),
      fetch(`${API}/brands`)
    ]);

  const [employeeData, assignmentData, podData, brandData] =
    await Promise.all([
      employeeResponse.json(),
      assignmentResponse.json(),
      podResponse.json(),
      brandResponse.json()
    ]);

  if (
    !employeeResponse.ok ||
    !assignmentResponse.ok ||
    !podResponse.ok ||
    !brandResponse.ok
  ) {
    throw new Error("Unable to load roster supporting data.");
  }

  return {
    employees: Array.isArray(employeeData)
      ? employeeData
      : employeeData.employees || employeeData.data || [],
    assignments: Array.isArray(assignmentData)
      ? assignmentData
      : assignmentData.assignments || assignmentData.data || [],
    pods: Array.isArray(podData)
      ? podData
      : podData.pods || podData.data || [],
    brands: Array.isArray(brandData)
      ? brandData
      : brandData.brands || brandData.data || []
  };
};

const loadRosterData = async (selectedMonth, filters = {}) => {
  const params = new URLSearchParams({ month: selectedMonth });

  if (filters.podId) params.set("podId", filters.podId);
  if (filters.brandId) params.set("brandId", filters.brandId);
  if (filters.processId) params.set("processId", filters.processId);

  const response = await fetch(`${API}/roster?${params.toString()}`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to load roster.");
  }

  return {
    entries: data.entries || [],
    gaps: data.gaps || []
  };
};

function Roster() {
  const [month, setMonth] = useState(currentMonth());
  const [entries, setEntries] = useState([]);
  const [gaps, setGaps] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [pods, setPods] = useState([]);
  const [brands, setBrands] = useState([]);

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  const [view, setView] = useState("manager");
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [selectedPod, setSelectedPod] = useState("");
  const [selectedBrand, setSelectedBrand] = useState("");
  const [selectedProcess, setSelectedProcess] = useState("");
  const [search, setSearch] = useState("");

  const [changingEntry, setChangingEntry] = useState("");
  const [replacementEmployee, setReplacementEmployee] = useState("");
  const [addingGap, setAddingGap] = useState("");
  const [gapEmployee, setGapEmployee] = useState("");

  const fetchRoster = async (selectedMonth = month, filters = {}) => {
    try {
      setLoading(true);
      setError("");

      const podId = filters.podId !== undefined
        ? filters.podId
        : selectedPod;
      const brandId = filters.brandId !== undefined
        ? filters.brandId
        : selectedBrand;
      const processId = filters.processId !== undefined
        ? filters.processId
        : selectedProcess;

      const data = await loadRosterData(selectedMonth, {
        podId,
        brandId,
        processId
      });
      setEntries(data.entries);
      setGaps(data.gaps);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    loadRosterSupportingData()
      .then(data => {
        if (active) {
          setEmployees(data.employees);
          setAssignments(data.assignments);
          setPods(data.pods);
          setBrands(data.brands);
        }
      })
      .catch(err => {
        if (active) setError(err.message);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    loadRosterData(month, {
      podId: selectedPod,
      brandId: selectedBrand,
      processId: selectedProcess
    })
      .then(data => {
        if (active) {
          setEntries(data.entries);
          setGaps(data.gaps);
        }
      })
      .catch(err => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [month, selectedPod, selectedBrand, selectedProcess]);

  const activeEmployees = useMemo(
    () => employees.filter(employee => employee.status !== "inactive"),
    [employees]
  );

  const processOptions = useMemo(
    () =>
      brands.flatMap(brand =>
        (brand.processes || []).map(process => ({
          ...process,
          brandName: brand.brandName
        }))
      ),
    [brands]
  );

  const filteredEntries = useMemo(() => {
    return entries.filter(entry => {
      const employeeName = entry.employeeId?.name || "";
      const employeeCode = entry.employeeId?.employeeCode || "";
      const brandName = entry.brandId?.brandName || "";
      const processName = entry.brandProcessId?.processName || "";

      const searchText = [
        employeeName,
        employeeCode,
        brandName,
        processName,
        entry.date
      ].join(" ").toLowerCase();

      const matchesSearch = searchText.includes(search.toLowerCase());

      const matchesEmployee =
        view === "manager" ||
        !selectedEmployee ||
        entry.employeeId?._id === selectedEmployee;

      const employeePodId =
        entry.employeeId?.podId?._id ||
        entry.employeeId?.podId ||
        "";

      const matchesPod =
        view === "employee" ||
        !selectedPod ||
        String(employeePodId) === String(selectedPod);

      const matchesBrand =
        view === "employee" ||
        !selectedBrand ||
        String(entry.brandId?._id) === String(selectedBrand);

      const matchesProcess =
        view === "employee" ||
        !selectedProcess ||
        String(entry.brandProcessId?._id) === String(selectedProcess);

      return (
        matchesSearch &&
        matchesEmployee &&
        matchesPod &&
        matchesBrand &&
        matchesProcess
      );
    });
  }, [
    entries,
    search,
    view,
    selectedEmployee,
    selectedPod,
    selectedBrand,
    selectedProcess
  ]);

  const visibleGaps = useMemo(() => {
    if (view === "manager") {
      return gaps.filter(gap => {
        const matchesBrand =
          !selectedBrand ||
          String(gap.brandId?._id) === String(selectedBrand);

        const matchesProcess =
          !selectedProcess ||
          String(gap.brandProcessId?._id) === String(selectedProcess);

        return matchesBrand && matchesProcess;
      });
    }

    // Employees see their own schedule, not manager-wide coverage gaps.
    return [];
  }, [gaps, view, selectedBrand, selectedProcess]);

  const scheduledCount = entries.length;

  const generateMonthlyRoster = async () => {
    if (!month) {
      alert("Please select a month.");
      return;
    }

    const confirmed = window.confirm(
      `Generate the roster for ${month}? This will create the monthly schedule.`
    );

    if (!confirmed) return;

    try {
      setGenerating(true);
      setError("");

      const response = await fetch(`${API}/roster/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to generate roster.");
      }

      alert(
        `Roster generated successfully!\n\n` +
        `Assignments: ${data.totalAssignments}\n` +
        `Coverage gaps: ${data.totalCoverageGaps}`
      );

      await fetchRoster(month);
    } catch (err) {
      alert(err.message);
      await fetchRoster(month);
    } finally {
      setGenerating(false);
    }
  };

  const revalidateMonthlyRoster = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API}/roster/${month}/revalidate`, {
        method: "POST"
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to revalidate roster.");
      }

      alert(
        `Roster revalidated.\n\n` +
        `Affected entries: ${data.affectedEntries}\n` +
        `Remaining coverage gaps: ${data.affectedGaps}`
      );
      await fetchRoster(month);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const getEligibleEmployees = entry => {
    return assignments
      .filter(assignment =>
        assignment.status === "active" &&
        assignment.brandProcessId?._id === entry.brandProcessId?._id &&
        assignment.employeeId?.status !== "inactive"
      )
      .map(assignment => ({
        ...assignment.employeeId,
        assignmentType: assignment.assignmentType
      }))
      .filter(employee => employee?._id);
  };

  const getGapEligibleEmployees = gap => {
    return assignments
      .filter(assignment =>
        assignment.status === "active" &&
        assignment.brandProcessId?._id === gap.brandProcessId?._id &&
        assignment.employeeId?.status !== "inactive"
      )
      .map(assignment => assignment.employeeId)
      .filter(employee => employee?._id);
  };

  const reassign = async entry => {
    if (!replacementEmployee) {
      alert("Please select a replacement employee.");
      return;
    }

    try {
      const response = await fetch(
        `${API}/roster/entries/${entry._id}/reassign`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId: replacementEmployee
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to reassign employee.");
      }

      setChangingEntry("");
      setReplacementEmployee("");

      alert("Employee reassigned successfully.");
      await fetchRoster(month);
    } catch (err) {
      alert(err.message);
    }
  };

  const addEmployeeToGap = async gap => {
    if (!gapEmployee) {
      alert("Please select an authorized employee.");
      return;
    }

    try {
      const response = await fetch(
        `${API}/roster/gaps/${gap._id}/add-employee`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ employeeId: gapEmployee })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to add employee.");
      }

      setAddingGap("");
      setGapEmployee("");
      alert(data.message);
      await fetchRoster(month);
    } catch (err) {
      alert(err.message);
    }
  };

  const openReassign = entry => {
    setChangingEntry(entry._id);
    setReplacementEmployee("");
  };

  const cancelReassign = () => {
    setChangingEntry("");
    setReplacementEmployee("");
  };

  const employeeEntries = filteredEntries;

  const monthLabel = month
    ? new Date(`${month}-01T00:00:00`).toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric"
      })
    : "";

  const groupedEntries = employeeEntries.reduce((groups, entry) => {
    if (!groups[entry.date]) groups[entry.date] = [];
    groups[entry.date].push(entry);
    return groups;
  }, {});

  if (loading) {
    return <div className="page-loading">Loading roster...</div>;
  }

  return (
    <div className="roster-page">
      <div className="roster-heading">
        <div>
          <h1>Roster Management</h1>
          <p>
            Plan daily schedules, monitor coverage and manage employee
            assignments.
          </p>
        </div>

        <button
          className="refresh-btn"
          onClick={() => fetchRoster(month)}
          title="Refresh roster"
        >
          <RefreshCw size={17} />
        </button>
      </div>

      <div className="roster-toolbar">
        <div className="roster-month-picker">
          <CalendarDays size={18} />
          <input
            type="month"
            value={month}
            onChange={event => {
              setLoading(true);
              setError("");
              setMonth(event.target.value);
            }}
          />
        </div>

        {view === "manager" && (
          <div className="roster-filter-controls">
            <select
              value={selectedPod}
              onChange={event => {
                setLoading(true);
                setError("");
                setSelectedPod(event.target.value);
              }}
              aria-label="Filter by pod"
            >
              <option value="">All pods</option>
              {pods.map(pod => (
                <option key={pod._id} value={pod._id}>
                  {pod.podName}
                </option>
              ))}
            </select>

            <select
              value={selectedBrand}
              onChange={event => {
                setLoading(true);
                setError("");
                setSelectedBrand(event.target.value);
                setSelectedProcess("");
              }}
              aria-label="Filter by brand"
            >
              <option value="">All brands</option>
              {brands.map(brand => (
                <option key={brand._id} value={brand._id}>
                  {brand.brandName}
                </option>
              ))}
            </select>

            <select
              value={selectedProcess}
              onChange={event => {
                setLoading(true);
                setError("");
                setSelectedProcess(event.target.value);
              }}
              aria-label="Filter by process"
            >
              <option value="">All processes</option>
              {processOptions
                .filter(process =>
                  !selectedBrand ||
                  String(process.brandId) === String(selectedBrand)
                )
                .map(process => (
                  <option key={process._id} value={process._id}>
                    {process.processName}
                    {process.brandName ? ` · ${process.brandName}` : ""}
                  </option>
                ))}
            </select>
          </div>
        )}

        <div className="roster-view-switch">
          <button
            className={view === "manager" ? "active" : ""}
            onClick={() => setView("manager")}
          >
            <Users size={16} />
            Manager View
          </button>

          <button
            className={view === "employee" ? "active" : ""}
            onClick={() => setView("employee")}
          >
            <UserRound size={16} />
            Employee View
          </button>
        </div>

        {view === "manager" && (
          <button
            className="refresh-btn"
            onClick={revalidateMonthlyRoster}
            title="Revalidate existing roster"
          >
            <RefreshCw size={17} />
            Revalidate
          </button>
        )}

        <button
          className="primary-btn roster-generate-btn"
          onClick={generateMonthlyRoster}
          disabled={generating}
        >
          <WandSparkles size={17} />
          {generating ? "Generating..." : "Generate Monthly Roster"}
        </button>
      </div>

      {error && (
        <div className="error-message">
          {error}
          <button onClick={() => fetchRoster(month)}>Retry</button>
        </div>
      )}

      {view === "employee" && (
        <div className="roster-employee-picker">
          <label>View employee schedule</label>
          <select
            value={selectedEmployee}
            onChange={event => setSelectedEmployee(event.target.value)}
          >
            <option value="">Select employee</option>
            {activeEmployees.map(employee => (
              <option key={employee._id} value={employee._id}>
                {employee.name} ({employee.employeeCode})
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="roster-summary">
        <div className="roster-summary-card">
          <div className="roster-summary-icon blue">
            <CalendarCheck />
          </div>
          <div>
            <span>Scheduled Assignments</span>
            <strong>{scheduledCount}</strong>
          </div>
        </div>

        <div className="roster-summary-card">
          <div className="roster-summary-icon green">
            <CheckCircle2 />
          </div>
          <div>
            <span>Coverage Complete</span>
            <strong>
              {gaps.filter(gap => gap.missingStaff === 0).length}
            </strong>
          </div>
        </div>

        <div className="roster-summary-card">
          <div className="roster-summary-icon orange">
            <AlertTriangle />
          </div>
          <div>
            <span>Coverage Gaps</span>
            <strong>{gaps.filter(gap => gap.missingStaff > 0 || gap.missingStaff === null).length}</strong>
          </div>
        </div>

        <div className="roster-summary-card">
          <div className="roster-summary-icon purple">
            <Users />
          </div>
          <div>
            <span>Employees Scheduled</span>
            <strong>
              {new Set(entries.map(entry => entry.employeeId?._id)).size}
            </strong>
          </div>
        </div>
      </div>

      <div className="roster-section">
        <div className="roster-section-heading">
          <div>
            <h2>{view === "manager" ? "Monthly Schedule" : "My Schedule"}</h2>
            <p>
              {view === "manager"
                ? `All employee assignments for ${monthLabel}.`
                : "Your assigned brands and processes for the selected month."}
            </p>
          </div>

          <div className="roster-search">
            <Search size={16} />
            <input
              placeholder="Search employee, brand, process or date..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </div>
        </div>

        {view === "employee" && !selectedEmployee ? (
          <div className="roster-empty">
            <UserRound size={30} />
            <strong>Select an employee</strong>
            <span>Choose an employee to view their monthly schedule.</span>
          </div>
        ) : Object.keys(groupedEntries).length === 0 ? (
          <div className="roster-empty">
            <CalendarDays size={32} />
            <strong>No roster entries found</strong>
            <span>
              {entries.length === 0
                ? "Generate the monthly roster after configuring employee assignments and availability."
                : "No schedule matches the selected employee or search."}
            </span>
          </div>
        ) : (
          <div className="roster-days">
            {Object.entries(groupedEntries).map(([date, dayEntries]) => (
              <div className="roster-day-card" key={date}>
                <div className="roster-day-heading">
                  <div className="roster-date">
                    <strong>{formatDate(date)}</strong>
                    <span>{getWeekday(date)}</span>
                  </div>

                  <span className="roster-day-count">
                    {dayEntries.length} scheduled
                  </span>
                </div>

                <div className="roster-entry-list">
                  {dayEntries.map(entry => {
                    const eligibleEmployees = getEligibleEmployees(entry);

                    return (
                      <div className="roster-entry" key={entry._id}>
                        <div className="roster-entry-employee">
                          <div className="roster-avatar">
                            {(entry.employeeId?.name || "?")
                              .charAt(0).toUpperCase()}
                          </div>

                          <div>
                            <strong>
                              {entry.employeeId?.name || "Unknown employee"}
                            </strong>
                            <small>
                              {entry.employeeId?.employeeCode || ""}
                            </small>
                          </div>
                        </div>

                        <div className="roster-entry-work">
                          <strong>{entry.brandId?.brandName || "Unknown brand"}</strong>
                          <span>
                            {entry.brandProcessId?.processName || "Unknown process"}
                          </span>
                        </div>

                        <div className="roster-entry-type">
                          <span className={`assignment-type ${entry.assignmentType}`}>
                            {entry.assignmentType}
                          </span>
                          {entry.source === "manual" && (
                            <small className="manual-label">Manually changed</small>
                          )}
                          {entry.conflictStatus === "conflict" && (
                            <small className="roster-conflict-label">
                              Conflict: {entry.conflictReason}
                            </small>
                          )}
                        </div>

                        {view === "manager" && (
                          <div className="roster-entry-action">
                            {changingEntry === entry._id ? (
                              <div className="reassign-controls">
                                <select
                                  value={replacementEmployee}
                                  onChange={event =>
                                    setReplacementEmployee(event.target.value)
                                  }
                                >
                                  <option value="">Choose replacement</option>
                                  {eligibleEmployees
                                    .filter(employee =>
                                      employee._id !== entry.employeeId?._id
                                    )
                                    .map(employee => (
                                      <option
                                        key={employee._id}
                                        value={employee._id}
                                      >
                                        {employee.name} ({employee.employeeCode})
                                      </option>
                                    ))}
                                </select>

                                <button
                                  className="approve-btn"
                                  onClick={() => reassign(entry)}
                                >
                                  Save
                                </button>

                                <button
                                  className="reject-btn"
                                  onClick={cancelReassign}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                className="roster-change-btn"
                                onClick={() => openReassign(entry)}
                              >
                                <ArrowRightLeft size={15} />
                                Change
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {view === "manager" && (
        <div className="roster-section">
          <div className="roster-section-heading">
            <div>
              <h2>Coverage & Attention Required</h2>
              <p>
                These are the process dates that need review before the roster
                can be considered complete.
              </p>
            </div>
          </div>

          {visibleGaps.length === 0 ? (
            <div className="roster-success">
              <CheckCircle2 size={21} />
              <div>
                <strong>No coverage gaps recorded</strong>
                <span>
                  There are no recorded staffing gaps for this month.
                </span>
              </div>
            </div>
          ) : (
            <div className="roster-gap-list">
              {visibleGaps.map(gap => (
                <div className="roster-gap-card" key={gap._id}>
                  <div className="roster-gap-icon">
                    <AlertTriangle size={19} />
                  </div>

                  <div className="roster-gap-details">
                    <strong>
                      {gap.brandId?.brandName || "Unknown brand"} ·{" "}
                      {gap.brandProcessId?.processName || "Unknown process"}
                    </strong>

                    <span>{formatDate(gap.date)}</span>
                    <small>{gap.reason}</small>
                  </div>

                  <div className="roster-gap-count">
                    {gap.missingStaff === null
                      ? "Setup required"
                      : `${gap.missingStaff} missing`}
                  </div>

                  {gap.missingStaff > 0 && (
                    <div className="roster-gap-action">
                      {addingGap === gap._id ? (
                        <>
                          <select
                            value={gapEmployee}
                            onChange={event =>
                              setGapEmployee(event.target.value)
                            }
                            aria-label="Authorized employee"
                          >
                            <option value="">Choose authorized employee</option>
                            {getGapEligibleEmployees(gap).map(employee => (
                              <option key={employee._id} value={employee._id}>
                                {employee.name} ({employee.employeeCode})
                              </option>
                            ))}
                          </select>
                          <button
                            className="approve-btn"
                            onClick={() => addEmployeeToGap(gap)}
                          >
                            Add
                          </button>
                          <button
                            className="reject-btn"
                            onClick={() => {
                              setAddingGap("");
                              setGapEmployee("");
                            }}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          className="roster-change-btn"
                          onClick={() => {
                            setAddingGap(gap._id);
                            setGapEmployee("");
                          }}
                        >
                          Add Employee
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default Roster;
