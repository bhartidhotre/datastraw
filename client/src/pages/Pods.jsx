
import { useEffect, useState } from "react";
import {
  Network,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  X,
  Users
} from "lucide-react";
import API_BASE_URL from "../config/api";

const POD_API = `${API_BASE_URL}/pods`;
const EMPLOYEE_API = `${API_BASE_URL}/employees`;

const initialForm = {
  podName: "",
  podCode: "",
  description: "",
  podLead: "",
  employeeIds: []
};

const loadPodData = async () => {
  const [podResponse, employeeResponse] = await Promise.all([
    fetch(POD_API),
    fetch(EMPLOYEE_API)
  ]);
  const [podResult, employeeResult] = await Promise.all([
    podResponse.json(),
    employeeResponse.json()
  ]);

  if (!podResponse.ok || !podResult.success) {
    throw new Error(podResult.message || "Failed to fetch Pods");
  }

  if (!employeeResponse.ok || !employeeResult.success) {
    throw new Error(employeeResult.message || "Failed to fetch employees");
  }

  return {
    pods: podResult.data,
    employees: employeeResult.data
  };
};

function Pods() {
  const [pods, setPods] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(initialForm);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await loadPodData();
      setPods(data.pods);
      setEmployees(data.employees);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    loadPodData()
      .then(data => {
        if (active) {
          setPods(data.pods);
          setEmployees(data.employees);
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

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

 const handleMemberChange = (employeeId) => {
  setFormData((prev) => {
    const isSelected = prev.employeeIds.includes(employeeId);

    const updatedIds = isSelected
      ? prev.employeeIds.filter((id) => id !== employeeId)
      : [...prev.employeeIds, employeeId];

    return {
      ...prev,
      employeeIds: updatedIds,
      podLead: updatedIds.includes(prev.podLead)
        ? prev.podLead
        : ""
    };
  });
};

  const openAddForm = () => {
    setEditingId(null);
    setFormData(initialForm);
    setFormError("");
    setShowForm(true);
  };

  const openEditForm = (pod) => {
    setEditingId(pod._id);

    setFormData({
      podName: pod.podName,
      podCode: pod.podCode,
      description: pod.description || "",
      podLead: pod.podLead?._id || "",
      employeeIds: pod.employees.map((employee) => employee._id)
    });

    setFormError("");
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData(initialForm);
    setFormError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!formData.podName.trim() || !formData.podCode.trim()) {
      setFormError("Pod name and Pod code are required.");
      return;
    }

    if (
      formData.podLead &&
      !formData.employeeIds.includes(formData.podLead)
    ) {
      setFormError("The Pod Lead must also be a member of the Pod.");
      return;
    }

    try {
      setSaving(true);

      const isEditing = Boolean(editingId);

      const response = await fetch(
        isEditing ? `${POD_API}/${editingId}` : POD_API,
        {
          method: isEditing ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            ...formData,
            podName: formData.podName.trim(),
            podCode: formData.podCode.trim()
          })
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save Pod");
      }

      closeForm();
      await fetchData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (pod) => {
    const confirmed = window.confirm(
      `Delete ${pod.podName}? Its employees will remain in Datastraw but will become unassigned.`
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`${POD_API}/${pod._id}`, {
        method: "DELETE"
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to delete Pod");
      }

      await fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  const availableEmployees = employees.filter(
    (employee) =>
      employee.status === "active" &&
      (!employee.podId || employee.podId === editingId)
  );

  return (
    <div className="page-container">

      <div className="page-header">
        <div>
          <h1>Pods</h1>
          <p>Organize employees into teams and assign Pod Leads.</p>
        </div>

        <div className="employee-actions">
          <button
            className="secondary-button"
            onClick={fetchData}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button className="primary-button" onClick={openAddForm}>
            <Plus size={17} />
            Add Pod
          </button>
        </div>
      </div>

      <div className="employee-summary">
        <div className="summary-icon">
          <Network size={22} />
        </div>

        <div>
          <p>Total Pods</p>
          <h2>{pods.length}</h2>
        </div>
      </div>

      {showForm && (
        <div className="form-card">

          <div className="form-heading">
            <div>
              <h3>{editingId ? "Edit Pod" : "Create New Pod"}</h3>
              <p>Configure the team and its employee members.</p>
            </div>

            <button className="close-button" onClick={closeForm} type="button">
              <X size={19} />
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-grid">

              <div className="form-group">
                <label>Pod Name</label>
                <input
                  name="podName"
                  value={formData.podName}
                  onChange={handleChange}
                  placeholder="e.g. Fashion Operations"
                  required
                />
              </div>

              <div className="form-group">
                <label>Pod Code</label>
                <input
                  name="podCode"
                  value={formData.podCode}
                  onChange={handleChange}
                  placeholder="e.g. POD001"
                  required
                />
              </div>

              <div className="form-group">
                <label>Pod Lead</label>
                <select
                  name="podLead"
                  value={formData.podLead}
                  onChange={handleChange}
                >
                  <option value="">Select Pod Lead</option>
                  {formData.employeeIds.map((id) => {
                    const employee = employees.find((item) => item._id === id);
                    if (!employee) return null;

                    return (
                      <option key={id} value={id}>
                        {employee.name} ({employee.employeeCode})
                      </option>
                    );
                  })}
                </select>
              </div>



<div className="form-group full-width">
  <label>Team Members</label>

  <div className="employee-selection-list">
    {availableEmployees.length === 0 ? (
      <p className="no-members">
        No available employees to assign.
      </p>
    ) : (
      availableEmployees.map((employee) => {
        const isSelected = formData.employeeIds.includes(employee._id);

        return (
          <button
            key={employee._id}
            type="button"
            className={`employee-option ${
              isSelected ? "selected" : ""
            }`}
            onClick={() => handleMemberChange(employee._id)}
          >
            <span className="employee-option-check">
              {isSelected ? "✓" : ""}
            </span>

            <span>
              <strong>{employee.name}</strong>
              <small>{employee.employeeCode}</small>
            </span>
          </button>
        );
      })
    )}
  </div>

  <small>
    Click an employee to select or deselect them.
    Selected employees: {formData.employeeIds.length}
  </small>
</div>


              <div className="form-group full-width">
                <label>Description</label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  placeholder="Describe this Pod's responsibilities..."
                  rows="3"
                />
              </div>

            </div>

            {formError && <p className="form-error">{formError}</p>}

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
                {saving ? "Saving..." : editingId ? "Update Pod" : "Create Pod"}
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="table-card table-message">Loading Pods...</div>
      ) : error ? (
        <div className="table-card table-message error-message">
          {error}
          <button onClick={fetchData}>Try again</button>
        </div>
      ) : pods.length === 0 ? (
        <div className="table-card table-message">
          <Network size={32} />
          <h3>No Pods created yet</h3>
          <p>Create your first Pod to organize your employees.</p>
        </div>
      ) : (
        <div className="pod-grid">
          {pods.map((pod) => (
            <div className="pod-card" key={pod._id}>

              <div className="pod-card-header">
                <div className="pod-icon">
                  <Network size={21} />
                </div>

                <div className="pod-actions">
                  <button
                    className="icon-button edit-button"
                    title="Edit Pod"
                    onClick={() => openEditForm(pod)}
                  >
                    <Pencil size={16} />
                  </button>

                  <button
                    className="icon-button delete-button"
                    title="Delete Pod"
                    onClick={() => handleDelete(pod)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              <h3>{pod.podName}</h3>
              <p className="pod-code">{pod.podCode}</p>

              <div className="pod-lead">
                <span>Pod Lead</span>
                <strong>
                  {pod.podLead?.name || "Not assigned"}
                </strong>
              </div>

              <div className="pod-members-heading">
                <span>
                  <Users size={15} />
                  Team Members
                </span>
                <strong>{pod.employees.length}</strong>
              </div>

              {pod.employees.length > 0 ? (
                <div className="pod-member-list">
                  {pod.employees.map((employee) => (
                    <div className="pod-member" key={employee._id}>
                      <span>{employee.name}</span>
                      <small>{employee.employeeCode}</small>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="no-members">No employees assigned yet.</p>
              )}

              {pod.description && (
                <p className="pod-description">{pod.description}</p>
              )}

            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Pods;
