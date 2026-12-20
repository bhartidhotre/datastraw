
import { useEffect, useMemo, useState } from "react";
import {
    Plus,
    Pencil,
    Trash2,
    X,
    Users,
    Building2,
    Settings2,
    Search,
    RefreshCw
} from "lucide-react";
import API_BASE_URL from "../config/api";

const API = API_BASE_URL;

const emptyForm = {
    employeeId: "",
    brandId: "",
    brandProcessId: "",
    assignmentType: "primary"
};

const loadAssignmentData = async () => {
    const [employeeResponse, brandResponse, assignmentResponse] =
        await Promise.all([
            fetch(`${API}/employees`),
            fetch(`${API}/brands`),
            fetch(`${API}/assignments`)
        ]);

    const [employeeData, brandData, assignmentData] = await Promise.all([
        employeeResponse.json(),
        brandResponse.json(),
        assignmentResponse.json()
    ]);

    if (
        !employeeResponse.ok ||
        !brandResponse.ok ||
        !assignmentResponse.ok
    ) {
        throw new Error(
            employeeData.message ||
            brandData.message ||
            assignmentData.message ||
            "Unable to load assignment data."
        );
    }

    return {
        employees: Array.isArray(employeeData)
            ? employeeData
            : employeeData.employees || employeeData.data || [],
        brands: Array.isArray(brandData)
            ? brandData
            : brandData.brands || brandData.data || [],
        assignments: Array.isArray(assignmentData)
            ? assignmentData
            : assignmentData.assignments || assignmentData.data || []
    };
};

function Assignments() {
    const [employees, setEmployees] = useState([]);
    const [brands, setBrands] = useState([]);
    const [assignments, setAssignments] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [formData, setFormData] = useState(emptyForm);

    const [search, setSearch] = useState("");
    const [brandFilter, setBrandFilter] = useState("all");
    const [typeFilter, setTypeFilter] = useState("all");

    const fetchData = async () => {
        try {
            setLoading(true);
            setError("");
            const data = await loadAssignmentData();
            setEmployees(data.employees);
            setBrands(data.brands);
            setAssignments(data.assignments);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;

        loadAssignmentData()
            .then(data => {
                if (active) {
                    setEmployees(data.employees);
                    setBrands(data.brands);
                    setAssignments(data.assignments);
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


    const activeEmployees = useMemo(
    () => employees.filter(
        employee => employee.status !== "inactive"
    ),
    [employees]
);

    const activeBrands = useMemo(
        () => brands.filter(brand => brand.status === "active"),
        [brands]
    );

    const selectedBrand = brands.find(
        brand => brand._id === formData.brandId
    );

    const availableProcesses = (selectedBrand?.processes || []).filter(
        process => process.status === "active"
    );

    const filteredAssignments = assignments.filter(assignment => {
        const employeeName = assignment.employeeId?.name || "";
        const employeeCode = assignment.employeeId?.employeeCode || "";
        const brandName = assignment.brandId?.brandName || "";
        const processName = assignment.brandProcessId?.processName || "";

        const searchText = [
            employeeName,
            employeeCode,
            brandName,
            processName
        ].join(" ").toLowerCase();

        const matchesSearch = searchText.includes(search.toLowerCase());

        const matchesBrand =
            brandFilter === "all" ||
            assignment.brandId?._id === brandFilter;

        const matchesType =
            typeFilter === "all" ||
            assignment.assignmentType === typeFilter;

        return matchesSearch && matchesBrand && matchesType;
    });

    const primaryCount = assignments.filter(
        item => item.status === "active" &&
            item.assignmentType === "primary"
    ).length;

    const backupCount = assignments.filter(
        item => item.status === "active" &&
            item.assignmentType === "backup"
    ).length;

    const updateField = (field, value) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));
    };

    const openAddForm = () => {
        setEditingId(null);
        setFormData(emptyForm);
        setShowForm(true);
    };

    const openEditForm = (assignment) => {
        setEditingId(assignment._id);

        setFormData({
            employeeId: assignment.employeeId?._id || "",
            brandId: assignment.brandId?._id || "",
            brandProcessId: assignment.brandProcessId?._id || "",
            assignmentType: assignment.assignmentType
        });

        setShowForm(true);
    };

    const saveAssignment = async (e) => {
        e.preventDefault();

        if (
            !formData.employeeId ||
            !formData.brandId ||
            !formData.brandProcessId
        ) {
            alert("Please select an employee, brand and process.");
            return;
        }

        try {
            const url = editingId
                ? `${API}/assignments/${editingId}`
                : `${API}/assignments`;

            const response = await fetch(url, {
                method: editingId ? "PUT" : "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to save assignment."
                );
            }

            setShowForm(false);
            setEditingId(null);
            setFormData(emptyForm);

            await fetchData();
        } catch (err) {
            alert(err.message);
        }
    };

    const deleteAssignment = async (id) => {
        if (!window.confirm("Remove this employee assignment?")) {
            return;
        }

        try {
            const response = await fetch(
                `${API}/assignments/${id}`,
                { method: "DELETE" }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to delete assignment."
                );
            }

            await fetchData();
        } catch (err) {
            alert(err.message);
        }
    };

    if (loading) {
        return <div className="page-loading">Loading assignments...</div>;
    }

    return (
        <div className="assignments-page">
            <div className="page-heading">
                <div>
                    <h1>Employee Assignments</h1>
                    <p>
                        Connect employees to brands and their processes.
                    </p>
                </div>

                <button
                    className="primary-btn"
                    onClick={openAddForm}
                >
                    <Plus size={17} />
                    New Assignment
                </button>
            </div>

            {error && (
                <div className="error-message">
                    {error}
                    <button onClick={fetchData}>Retry</button>
                </div>
            )}

            <div className="assignment-summary">
                <div className="assignment-stat">
                    <Users />
                    <div>
                        <strong>{assignments.length}</strong>
                        <span>Total Assignments</span>
                    </div>
                </div>

                <div className="assignment-stat">
                    <Building2 />
                    <div>
                        <strong>{primaryCount}</strong>
                        <span>Primary Assignments</span>
                    </div>
                </div>

                <div className="assignment-stat">
                    <Settings2 />
                    <div>
                        <strong>{backupCount}</strong>
                        <span>Backup Assignments</span>
                    </div>
                </div>
            </div>

            <div className="assignment-toolbar">
                <div className="assignment-search">
                    <Search size={17} />
                    <input
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search employee, brand or process..."
                    />
                </div>

                <select
                    value={brandFilter}
                    onChange={e => setBrandFilter(e.target.value)}
                >
                    <option value="all">All Brands</option>
                    {brands.map(brand => (
                        <option key={brand._id} value={brand._id}>
                            {brand.brandName}
                        </option>
                    ))}
                </select>

                <select
                    value={typeFilter}
                    onChange={e => setTypeFilter(e.target.value)}
                >
                    <option value="all">All Types</option>
                    <option value="primary">Primary</option>
                    <option value="backup">Backup</option>
                </select>

                <button
                    className="refresh-btn"
                    onClick={fetchData}
                    title="Refresh"
                >
                    <RefreshCw size={16} />
                </button>
            </div>

            <div className="assignment-table-container">
                <table className="assignment-table">
                    <thead>
                        <tr>
                            <th>Employee</th>
                            <th>Brand</th>
                            <th>Process</th>
                            <th>Assignment Type</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>

                    <tbody>
                        {filteredAssignments.map(assignment => (
                            <tr key={assignment._id}>
                                <td>
                                    <div className="assignment-employee">
                                        <div className="employee-avatar">
                                            {(assignment.employeeId?.name || "?")
                                                .charAt(0).toUpperCase()}
                                        </div>
                                        <div>
                                            <strong>
                                                {assignment.employeeId?.name || "Unknown"}
                                            </strong>
                                            <small>
                                                {assignment.employeeId?.employeeCode || ""}
                                            </small>
                                        </div>
                                    </div>
                                </td>

                                <td>
                                    <strong>
                                        {assignment.brandId?.brandName || "Unknown"}
                                    </strong>
                                    <small className="table-subtext">
                                        {assignment.brandId?.brandCode || ""}
                                    </small>
                                </td>

                                <td>
                                    <strong>
                                        {assignment.brandProcessId?.processName || "Unknown"}
                                    </strong>
                                    <small className="table-subtext">
                                        {assignment.brandProcessId?.processCode || ""}
                                    </small>
                                </td>

                                <td>
                                    <span className={`assignment-type ${assignment.assignmentType}`}>
                                        {assignment.assignmentType}
                                    </span>
                                </td>

                                <td>
                                    <span className={`assignment-status ${assignment.status}`}>
                                        {assignment.status}
                                    </span>
                                </td>

                                <td>
                                    <div className="assignment-actions">
                                        <button
                                            title="Edit assignment"
                                            onClick={() => openEditForm(assignment)}
                                        >
                                            <Pencil size={15} />
                                        </button>

                                        <button
                                            title="Delete assignment"
                                            className="delete-icon"
                                            onClick={() => deleteAssignment(assignment._id)}
                                        >
                                            <Trash2 size={15} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}

                        {filteredAssignments.length === 0 && (
                            <tr>
                                <td colSpan="6">
                                    <div className="assignment-empty">
                                        <Users size={30} />
                                        <strong>No assignments found</strong>
                                        <span>
                                            Add an assignment or change your filters.
                                        </span>
                                    </div>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {showForm && (
                <div className="modal-overlay">
                    <form
                        className="management-modal assignment-modal"
                        onSubmit={saveAssignment}
                    >
                        <div className="modal-heading">
                            <div>
                                <h2>
                                    {editingId
                                        ? "Edit Assignment"
                                        : "Create Assignment"}
                                </h2>
                                <p>
                                    Select an employee and the process they can work on.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="close-btn"
                                onClick={() => setShowForm(false)}
                            >
                                <X />
                            </button>
                        </div>

                        <div className="assignment-form-fields">
                            <div className="form-group">
                                <label>Employee *</label>
                                <select
                                    value={formData.employeeId}
                                    onChange={e =>
                                        updateField("employeeId", e.target.value)
                                    }
                                    required
                                >
                                    <option value="">Select employee</option>
                                    {activeEmployees.map(employee => (
                                        <option
                                            key={employee._id}
                                            value={employee._id}
                                        >
                                            {employee.name} ({employee.employeeCode})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group">
                                <label>Brand *</label>
                                <select
                                    value={formData.brandId}
                                    onChange={e => {
                                        setFormData(prev => ({
                                            ...prev,
                                            brandId: e.target.value,
                                            brandProcessId: ""
                                        }));
                                    }}
                                    required
                                >
                                    <option value="">Select brand</option>
                                    {activeBrands.map(brand => (
                                        <option
                                            key={brand._id}
                                            value={brand._id}
                                        >
                                            {brand.brandName} ({brand.brandCode})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group">
                                <label>Process *</label>
                                <select
                                    value={formData.brandProcessId}
                                    onChange={e =>
                                        updateField(
                                            "brandProcessId",
                                            e.target.value
                                        )
                                    }
                                    disabled={!formData.brandId}
                                    required
                                >
                                    <option value="">Select process</option>
                                    {availableProcesses.map(process => (
                                        <option
                                            key={process._id}
                                            value={process._id}
                                        >
                                            {process.processName} ({process.processCode})
                                        </option>
                                    ))}
                                </select>
                                {formData.brandId && availableProcesses.length === 0 && (
                                    <small>
                                        This brand has no active processes.
                                    </small>
                                )}
                            </div>

                            <div className="form-group">
                                <label>Assignment Type *</label>
                                <select
                                    value={formData.assignmentType}
                                    onChange={e =>
                                        updateField(
                                            "assignmentType",
                                            e.target.value
                                        )
                                    }
                                >
                                    <option value="primary">
                                        Primary - Regular team member
                                    </option>
                                    <option value="backup">
                                        Backup - Authorized alternative
                                    </option>
                                </select>
                            </div>
                        </div>

                        <div className="assignment-note">
                            <strong>Remember:</strong> An assignment establishes
                            eligibility. Actual roster allocation will also
                            check employee availability and staffing requirements.
                        </div>

                        <div className="modal-actions">
                            <button
                                type="button"
                                className="secondary-btn"
                                onClick={() => setShowForm(false)}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="primary-btn"
                            >
                                {editingId
                                    ? "Save Changes"
                                    : "Create Assignment"}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

export default Assignments;
