
import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CalendarCheck,
  Clock,
  Plus,
  Trash2,
  RefreshCw,
  Users
} from "lucide-react";
import API_BASE_URL from "../config/api";

const API = API_BASE_URL;

const DAYS = [
  { label: "Sun", value: 0 },
  { label: "Mon", value: 1 },
  { label: "Tue", value: 2 },
  { label: "Wed", value: 3 },
  { label: "Thu", value: 4 },
  { label: "Fri", value: 5 },
  { label: "Sat", value: 6 }
];

const emptyTimeOff = {
  employeeId: "",
  type: "leave",
  startDate: "",
  endDate: "",
  reason: ""
};

const emptyHoliday = {
  holidayName: "",
  date: "",
  description: ""
};

const loadAvailabilityData = async () => {
  const response = await fetch(`${API}/availability`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to load availability.");
  }

  return data;
};

function Availability() {
  const [employees, setEmployees] = useState([]);
  const [availabilities, setAvailabilities] = useState([]);
  const [timeOffs, setTimeOffs] = useState([]);
  const [holidays, setHolidays] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [weeklyOffDays, setWeeklyOffDays] = useState([]);
  const [revalidationMonth, setRevalidationMonth] = useState("");

  const [timeOffForm, setTimeOffForm] = useState(emptyTimeOff);
  const [holidayForm, setHolidayForm] = useState(emptyHoliday);

  const [savingWeeklyOff, setSavingWeeklyOff] = useState(false);
  const [savingTimeOff, setSavingTimeOff] = useState(false);
  const [savingHoliday, setSavingHoliday] = useState(false);

  const activeEmployees = useMemo(
    () => employees.filter(employee => employee.status !== "inactive"),
    [employees]
  );

  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await loadAvailabilityData();

      setEmployees(data.employees || []);
      setAvailabilities(data.availabilities || []);
      setTimeOffs(data.timeOffs || []);
      setHolidays(data.holidays || []);

      const firstActive = data.employees?.find(
          employee => employee.status !== "inactive"
      );
      const nextSelectedEmployee =
        selectedEmployee || firstActive?._id || "";

      if (!selectedEmployee && firstActive) {
        setSelectedEmployee(firstActive._id);
      }
      const record = (data.availabilities || []).find(
        item => item.employeeId?._id === nextSelectedEmployee
      );
      setWeeklyOffDays(record?.weeklyOffDays || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    loadAvailabilityData()
      .then(data => {
        if (!active) return;

        setEmployees(data.employees || []);
        setAvailabilities(data.availabilities || []);
        setTimeOffs(data.timeOffs || []);
        setHolidays(data.holidays || []);

        const firstActive = data.employees?.find(
          employee => employee.status !== "inactive"
        );

        if (firstActive) {
          setSelectedEmployee(firstActive._id);
          const record = (data.availabilities || []).find(
            item => item.employeeId?._id === firstActive._id
          );
          setWeeklyOffDays(record?.weeklyOffDays || []);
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
  }, []);

  const handleEmployeeChange = event => {
    const employeeId = event.target.value;
    const record = availabilities.find(
      item => item.employeeId?._id === employeeId
    );

    setSelectedEmployee(employeeId);
    setWeeklyOffDays(record?.weeklyOffDays || []);
  };

  const toggleWeeklyOff = day => {
    setWeeklyOffDays(previous =>
      previous.includes(day)
        ? previous.filter(item => item !== day)
        : [...previous, day].sort((a, b) => a - b)
    );
  };

  const saveWeeklyOffs = async () => {
    if (!selectedEmployee) {
      alert("Please select an employee.");
      return;
    }

    if (!revalidationMonth) {
      alert("Please select the roster month to revalidate.");
      return;
    }

    try {
      setSavingWeeklyOff(true);

      const response = await fetch(
        `${API}/availability/weekly-offs/${selectedEmployee}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ weeklyOffDays, revalidationMonth })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save weekly offs.");
      }

      alert(
        data.revalidation
          ? `Weekly offs saved successfully.\nAffected entries: ${data.revalidation.affectedEntries}\nRemaining gaps: ${data.revalidation.affectedGaps}`
          : "Weekly offs saved successfully."
      );
      await fetchData();
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingWeeklyOff(false);
    }
  };

  const handleTimeOffChange = (field, value) => {
    setTimeOffForm(previous => ({
      ...previous,
      [field]: value,
      ...(field === "startDate" && previous.type === "compOff"
        ? { endDate: value }
        : {})
    }));
  };

  const submitTimeOff = async event => {
    event.preventDefault();

    if (!timeOffForm.employeeId) {
      alert("Please select an employee.");
      return;
    }

    if (
      timeOffForm.type === "compOff" &&
      timeOffForm.startDate !== timeOffForm.endDate
    ) {
      alert("Comp-off must be for a single date.");
      return;
    }

    try {
      setSavingTimeOff(true);

      const response = await fetch(`${API}/availability/time-off`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(timeOffForm)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to create time-off record.");
      }

      alert(
        data.revalidation
          ? `Time-off record added successfully.\nAffected entries: ${data.revalidation.affectedEntries}\nRemaining gaps: ${data.revalidation.affectedGaps}`
          : "Time-off record added successfully."
      );
      setTimeOffForm(emptyTimeOff);
      await fetchData();
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingTimeOff(false);
    }
  };

  const updateTimeOffStatus = async (id, status) => {
    try {
      const response = await fetch(
        `${API}/availability/time-off/${id}/status`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update request.");
      }

      if (data.revalidation) {
        alert(
          `Time-off status updated.\nAffected entries: ${data.revalidation.affectedEntries}\nRemaining gaps: ${data.revalidation.affectedGaps}`
        );
      }

      await fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  const deleteTimeOff = async id => {
    if (!window.confirm("Delete this time-off record?")) return;

    try {
      const response = await fetch(
        `${API}/availability/time-off/${id}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete record.");
      }

      if (data.revalidation) {
        alert(
          `Time-off record deleted.\nAffected entries: ${data.revalidation.affectedEntries}\nRemaining gaps: ${data.revalidation.affectedGaps}`
        );
      }

      await fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  const submitHoliday = async event => {
    event.preventDefault();

    try {
      setSavingHoliday(true);

      const response = await fetch(`${API}/availability/holidays`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(holidayForm)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to add holiday.");
      }

      alert("Public holiday added successfully.");
      setHolidayForm(emptyHoliday);
      await fetchData();
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingHoliday(false);
    }
  };

  const deleteHoliday = async id => {
    if (!window.confirm("Delete this public holiday?")) return;

    try {
      const response = await fetch(
        `${API}/availability/holidays/${id}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete holiday.");
      }

      await fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  const employeeName = employee =>
    employee?.name || "Unknown employee";

  if (loading) {
    return <div className="page-loading">Loading availability...</div>;
  }

  return (
    <div className="availability-page">
      <div className="page-heading">
        <div>
          <h1>Availability Management</h1>
          <p>
            Manage weekly offs, employee time off and company holidays.
          </p>
        </div>

        <button className="refresh-btn" onClick={fetchData} title="Refresh">
          <RefreshCw size={17} />
        </button>
      </div>

      {error && (
        <div className="error-message">
          {error}
          <button onClick={fetchData}>Retry</button>
        </div>
      )}

      <div className="availability-summary">
        <div className="availability-stat">
          <Users />
          <div>
            <strong>{activeEmployees.length}</strong>
            <span>Active Employees</span>
          </div>
        </div>

        <div className="availability-stat">
          <Clock />
          <div>
            <strong>
              {timeOffs.filter(item => item.status === "pending").length}
            </strong>
            <span>Pending Requests</span>
          </div>
        </div>

        <div className="availability-stat">
          <CalendarCheck />
          <div>
            <strong>{holidays.length}</strong>
            <span>Company Holidays</span>
          </div>
        </div>
      </div>

      {/* WEEKLY OFF CONFIGURATION */}
      <section className="availability-section">
        <div className="availability-section-heading">
          <div className="section-icon">
            <CalendarDays />
          </div>
          <div>
            <h2>Weekly Off Configuration</h2>
            <p>Set the regular weekly off days for each employee.</p>
          </div>
        </div>

        <div className="weekly-off-content">
          <div className="form-group">
            <label>Select Employee</label>
            <select
              value={selectedEmployee}
              onChange={handleEmployeeChange}
            >
              <option value="">Select employee</option>
              {activeEmployees.map(employee => (
                <option key={employee._id} value={employee._id}>
                  {employee.name} ({employee.employeeCode})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="weekly-off-revalidation-month">
              Roster month to revalidate
            </label>
            <input
              id="weekly-off-revalidation-month"
              type="month"
              value={revalidationMonth}
              onChange={event => setRevalidationMonth(event.target.value)}
            />
            <p className="availability-hint">
              Saving weekly offs will revalidate only this roster month.
            </p>
          </div>

          <label className="weekly-off-label">
            Select weekly off days
          </label>

          <div className="weekday-selector">
            {DAYS.map(day => (
              <button
                type="button"
                key={day.value}
                disabled={!selectedEmployee}
                className={
                  weeklyOffDays.includes(day.value) ? "selected" : ""
                }
                onClick={() => toggleWeeklyOff(day.value)}
              >
                {day.label}
              </button>
            ))}
          </div>

          <p className="availability-hint">
            Selected days will be treated as the employee's recurring weekly
            offs. Select no days if the employee has no fixed weekly off.
          </p>

          <button
            className="primary-btn"
            onClick={saveWeeklyOffs}
            disabled={
              !selectedEmployee ||
              !revalidationMonth ||
              savingWeeklyOff
            }
          >
            {savingWeeklyOff ? "Saving..." : "Save Weekly Offs"}
          </button>
        </div>
      </section>

      {/* LEAVE AND COMP-OFF */}
      <section className="availability-section">
        <div className="availability-section-heading">
          <div className="section-icon">
            <CalendarCheck />
          </div>
          <div>
            <h2>Leaves & Comp-offs</h2>
            <p>Add employee time-off records and manage their approval status.</p>
          </div>
        </div>

        <form className="availability-form" onSubmit={submitTimeOff}>
          <div className="form-group">
            <label>Employee *</label>
            <select
              value={timeOffForm.employeeId}
              onChange={event =>
                handleTimeOffChange("employeeId", event.target.value)
              }
              required
            >
              <option value="">Select employee</option>
              {activeEmployees.map(employee => (
                <option key={employee._id} value={employee._id}>
                  {employee.name} ({employee.employeeCode})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Type *</label>
            <select
              value={timeOffForm.type}
              onChange={event => {
                const type = event.target.value;
                setTimeOffForm(previous => ({
                  ...previous,
                  type,
                  endDate: type === "compOff"
                    ? previous.startDate
                    : previous.endDate
                }));
              }}
            >
              <option value="leave">Leave</option>
              <option value="compOff">Comp-off</option>
            </select>
          </div>

          <div className="form-group">
            <label>Start Date *</label>
            <input
              type="date"
              value={timeOffForm.startDate}
              onChange={event =>
                handleTimeOffChange("startDate", event.target.value)
              }
              required
            />
          </div>

          <div className="form-group">
            <label>End Date *</label>
            <input
              type="date"
              min={timeOffForm.startDate || undefined}
              value={timeOffForm.endDate}
              onChange={event =>
                handleTimeOffChange("endDate", event.target.value)
              }
              disabled={timeOffForm.type === "compOff"}
              required
            />
          </div>

          <div className="form-group full-width">
            <label>Reason</label>
            <input
              type="text"
              placeholder="Enter reason (optional)"
              value={timeOffForm.reason}
              onChange={event =>
                handleTimeOffChange("reason", event.target.value)
              }
            />
          </div>

          <div className="form-submit">
            <button
              type="submit"
              className="primary-btn"
              disabled={savingTimeOff}
            >
              <Plus size={16} />
              {savingTimeOff ? "Adding..." : "Add Time Off"}
            </button>
          </div>
        </form>

        <div className="availability-table-container">
          <table className="availability-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Type</th>
                <th>Dates</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {timeOffs.map(item => (
                <tr key={item._id}>
                  <td>
                    <strong>{employeeName(item.employeeId)}</strong>
                    <small>{item.employeeId?.employeeCode || ""}</small>
                  </td>

                  <td>
                    <span className={`timeoff-type ${item.type}`}>
                      {item.type === "compOff" ? "Comp-off" : "Leave"}
                    </span>
                  </td>

                  <td>
                    {item.startDate}
                    {item.startDate !== item.endDate &&
                      ` to ${item.endDate}`}
                  </td>

                  <td>{item.reason || "—"}</td>

                  <td>
                    <span className={`timeoff-status ${item.status}`}>
                      {item.status}
                    </span>
                  </td>

                  <td>
                    <div className="availability-actions">
                      {item.status === "pending" && (
                        <>
                          <button
                            className="approve-btn"
                            onClick={() =>
                              updateTimeOffStatus(item._id, "approved")
                            }
                          >
                            Approve
                          </button>
                          <button
                            className="reject-btn"
                            onClick={() =>
                              updateTimeOffStatus(item._id, "rejected")
                            }
                          >
                            Reject
                          </button>
                        </>
                      )}

                      <button
                        className="delete-icon"
                        title="Delete"
                        onClick={() => deleteTimeOff(item._id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {timeOffs.length === 0 && (
                <tr>
                  <td colSpan="6" className="availability-empty">
                    No leave or comp-off records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* PUBLIC HOLIDAYS */}
      <section className="availability-section">
        <div className="availability-section-heading">
          <div className="section-icon">
            <CalendarDays />
          </div>
          <div>
            <h2>Company Public Holidays</h2>
            <p>
              Add holidays that can affect brand and process operations.
            </p>
          </div>
        </div>

        <form className="holiday-form" onSubmit={submitHoliday}>
          <div className="form-group">
            <label>Holiday Name *</label>
            <input
              type="text"
              placeholder="e.g. Republic Day"
              value={holidayForm.holidayName}
              onChange={event =>
                setHolidayForm(previous => ({
                  ...previous,
                  holidayName: event.target.value
                }))
              }
              required
            />
          </div>

          <div className="form-group">
            <label>Date *</label>
            <input
              type="date"
              value={holidayForm.date}
              onChange={event =>
                setHolidayForm(previous => ({
                  ...previous,
                  date: event.target.value
                }))
              }
              required
            />
          </div>

          <div className="form-group">
            <label>Description</label>
            <input
              type="text"
              placeholder="Optional description"
              value={holidayForm.description}
              onChange={event =>
                setHolidayForm(previous => ({
                  ...previous,
                  description: event.target.value
                }))
              }
            />
          </div>

          <button
            type="submit"
            className="primary-btn"
            disabled={savingHoliday}
          >
            <Plus size={16} />
            {savingHoliday ? "Adding..." : "Add Holiday"}
          </button>
        </form>

        <div className="holiday-list">
          {holidays.map(holiday => (
            <div className="holiday-card" key={holiday._id}>
              <div className="holiday-date">
                <CalendarDays size={19} />
              </div>

              <div className="holiday-details">
                <strong>{holiday.holidayName}</strong>
                <span>{holiday.date}</span>
                {holiday.description && (
                  <small>{holiday.description}</small>
                )}
              </div>

              <button
                className="delete-icon"
                title="Delete holiday"
                onClick={() => deleteHoliday(holiday._id)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}

          {holidays.length === 0 && (
            <div className="availability-empty">
              No company holidays added yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default Availability;
