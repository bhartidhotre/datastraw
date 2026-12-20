
import { useEffect, useMemo, useState } from "react";
import {
  Users,
  RefreshCw,
  Plus,
  X,
  UserPlus,
  Pencil,
  Trash2
} from "lucide-react";
import API_BASE_URL from "../config/api";

const API_URL = `${API_BASE_URL}/employees`;

const initialForm = {
  employeeCode: "",
  name: "",
  email: ""
};

const loadEmployeeData = async () => {
  const [employeeResponse, podResponse] = await Promise.all([
    fetch(API_URL),
    fetch(`${API_BASE_URL}/pods`)
  ]);
  const [result, podResult] = await Promise.all([
    employeeResponse.json(),
    podResponse.json()
  ]);

  if (!employeeResponse.ok || !result.success) {
    throw new Error(result.message || "Failed to fetch employees");
  }

  return {
    employees: result.data,
    pods: podResponse.ok && podResult.success ? podResult.data || [] : []
  };
};

function Employees() {
  const [employees, setEmployees] = useState([]);
  const [pods, setPods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [formData, setFormData] = useState(initialForm);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [podFilter, setPodFilter] = useState("all");

  // Fetch employees
  const fetchEmployees = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await loadEmployeeData();
      setEmployees(data.employees);
      setPods(data.pods);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    loadEmployeeData()
      .then(data => {
        if (active) {
          setEmployees(data.employees);
          setPods(data.pods);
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

  const filteredEmployees = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return employees.filter(employee => {
      const matchesSearch =
        !searchText ||
        [
          employee.name,
          employee.employeeCode,
          employee.email
        ].some(value =>
          String(value || "").toLowerCase().includes(searchText)
        );

      const matchesStatus =
        statusFilter === "all" ||
        employee.status === statusFilter;

      const employeePodId =
        typeof employee.podId === "object"
          ? employee.podId?._id
          : employee.podId;

      const matchesPod =
        podFilter === "all" ||
        (podFilter === "unassigned"
          ? !employeePodId
          : String(employeePodId) === String(podFilter));

      return matchesSearch && matchesStatus && matchesPod;
    });
  }, [employees, search, statusFilter, podFilter]);

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setPodFilter("all");
  };

  // Handle form input
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  // Open Add form
  const openAddForm = () => {
    setEditingId(null);
    setFormData(initialForm);
    setFormError("");
    setShowForm(true);
  };

  // Open Edit form with existing employee data
  const openEditForm = (employee) => {
    setEditingId(employee._id);

    setFormData({
      employeeCode: employee.employeeCode,
      name: employee.name,
      email: employee.email
    });

    setFormError("");
    setShowForm(true);
  };

  // Add or Update employee
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (
      !formData.employeeCode.trim() ||
      !formData.name.trim() ||
      !formData.email.trim()
    ) {
      setFormError("Please fill in all fields.");
      return;
    }

    try {
      setSaving(true);

      const isEditing = Boolean(editingId);

      const url = isEditing
        ? `${API_URL}/${editingId}`
        : API_URL;

      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          employeeCode: formData.employeeCode.trim(),
          name: formData.name.trim(),
          email: formData.email.trim()
        })
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save employee");
      }

      setShowForm(false);
      setEditingId(null);
      setFormData(initialForm);

      await fetchEmployees();

    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Close form
  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData(initialForm);
    setFormError("");
  };

  const handleDelete = async (employee) => {
  const confirmed = window.confirm(
    `Are you sure you want to delete ${employee.name}?`
  );

  if (!confirmed) return;

  try {
    const response = await fetch(`${API_URL}/${employee._id}`, {
      method: "DELETE"
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Failed to delete employee");
    }

    await fetchEmployees();

  } catch (err) {
    alert(err.message);
  }
};
  return (
    <div className="page-container">

      {/* Header */}
      <div className="page-header">
        <div>
          <h1>Employees</h1>
          <p>Manage and view your organization's employees.</p>
        </div>

        <div className="employee-actions">
          <button
            className="secondary-button"
            onClick={fetchEmployees}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button className="primary-button" onClick={openAddForm}>
            <Plus size={17} />
            Add Employee
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="employee-summary">
        <div className="summary-icon">
          <Users size={22} />
        </div>

        <div>
          <p>Total Employees</p>
          <h2>{employees.length}</h2>
        </div>
      </div>

      <div className="employee-filter-bar">
        <div className="employee-search">
          <label htmlFor="employee-search">Search employees</label>
          <input
            id="employee-search"
            type="search"
            value={search}
            placeholder="Name, employee code or email"
            onChange={event => setSearch(event.target.value)}
          />
        </div>

        <div className="employee-filter">
          <label htmlFor="employee-status-filter">Status</label>
          <select
            id="employee-status-filter"
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <div className="employee-filter">
          <label htmlFor="employee-pod-filter">Pod</label>
          <select
            id="employee-pod-filter"
            value={podFilter}
            onChange={event => setPodFilter(event.target.value)}
          >
            <option value="all">All pods</option>
            <option value="unassigned">Unassigned</option>
            {pods.map(pod => (
              <option key={pod._id} value={pod._id}>
                {pod.podName}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="secondary-button employee-clear-filter"
          onClick={clearFilters}
          disabled={
            !search &&
            statusFilter === "all" &&
            podFilter === "all"
          }
        >
          Clear filters
        </button>
      </div>

      {/* Add / Edit Form */}
      {showForm && (
        <div className="form-card">

          <div className="form-heading">
            <div>
              <h3>{editingId ? "Edit Employee" : "Add New Employee"}</h3>
              <p>
                {editingId
                  ? "Update the employee's information."
                  : "Enter the employee's basic information."}
              </p>
            </div>

            <button
              className="close-button"
              onClick={closeForm}
              type="button"
            >
              <X size={19} />
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-grid">

              <div className="form-group">
                <label>Employee ID</label>
                <input
                  type="text"
                  name="employeeCode"
                  placeholder="e.g. EMP001"
                  value={formData.employeeCode}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  name="name"
                  placeholder="Enter employee name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  name="email"
                  placeholder="employee@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  required
                />
              </div>

            </div>

            {formError && (
              <p className="form-error">{formError}</p>
            )}

            <div className="form-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={closeForm}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="primary-button"
                disabled={saving}
              >
                {editingId ? <Pencil size={16} /> : <UserPlus size={16} />}
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Employee"
                    : "Save Employee"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Employee Table */}
      <div className="table-card">

        <div className="table-heading">
          <h3>All Employees</h3>
          <span>{filteredEmployees.length} records</span>
        </div>

        {loading ? (
          <div className="table-message">Loading employees...</div>
        ) : error ? (
          <div className="table-message error-message">
            {error}
            <button onClick={fetchEmployees}>Try again</button>
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="table-message">
            <Users size={30} />
            <h3>No employees found</h3>
            <p>
              {employees.length === 0
                ? "Add your first employee to get started."
                : "No employees match the selected search or filters."}
            </p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="employee-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Employee ID</th>
                  <th>Email</th>
                  <th>Pod</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredEmployees.map((employee) => (
                  <tr key={employee._id}>
                    <td className="employee-name">{employee.name}</td>
                    <td>{employee.employeeCode}</td>
                    <td>{employee.email}</td>
                    <td>
                      {employee.podId ? "Assigned" : "Not assigned"}
                    </td>
                    <td>
                      <span className={`status-pill ${employee.status}`}>
                        {employee.status}
                      </span>
                    </td>
                    <td>
  <div className="table-actions">
    <button
      className="icon-button edit-button"
      title="Edit employee"
      onClick={() => openEditForm(employee)}
    >
      <Pencil size={16} />
    </button>

    <button
      className="icon-button delete-button"
      title="Delete employee"
      onClick={() => handleDelete(employee)}
    >
      <Trash2 size={16} />
    </button>
  </div>
</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default Employees;
