
import { useEffect, useState } from "react";
import {
    Plus,
    Pencil,
    Trash2,
    X,
    Building2,
    Settings2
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

const emptyBrand = {
    brandName: "",
    brandCode: "",
    website: "",
    description: ""
};

const emptyProcess = {
    processName: "",
    processCode: "",
    operatingDays: [1, 2, 3, 4, 5, 6],
    minimumStaffingByDay: DAYS.map(day => ({
        dayOfWeek: day.value,
        minimumStaff: 1
    })),
    holidayPolicy: "off"
};

const loadBrands = async () => {
    const response = await fetch(`${API}/brands`);
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Unable to load brands.");
    }

    return data.brands || [];
};

function Brands() {
    const [brands, setBrands] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [showBrandForm, setShowBrandForm] = useState(false);
    const [editingBrandId, setEditingBrandId] = useState(null);
    const [brandForm, setBrandForm] = useState(emptyBrand);

    const [selectedBrand, setSelectedBrand] = useState(null);
    const [showProcessForm, setShowProcessForm] = useState(false);
    const [editingProcessId, setEditingProcessId] = useState(null);
    const [processForm, setProcessForm] = useState(emptyProcess);

    const fetchBrands = async () => {
        try {
            setLoading(true);
            setError("");
            setBrands(await loadBrands());
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;

        loadBrands()
            .then(data => {
                if (active) setBrands(data);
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

    const handleBrandChange = (e) => {
        setBrandForm({
            ...brandForm,
            [e.target.name]: e.target.value
        });
    };

    const openAddBrand = () => {
        setEditingBrandId(null);
        setBrandForm(emptyBrand);
        setShowBrandForm(true);
    };

    const openEditBrand = (brand) => {
        setEditingBrandId(brand._id);
        setBrandForm({
            brandName: brand.brandName,
            brandCode: brand.brandCode,
            website: brand.website || "",
            description: brand.description || ""
        });
        setShowBrandForm(true);
    };

    const saveBrand = async (e) => {
        e.preventDefault();

        try {
            const url = editingBrandId
                ? `${API}/brands/${editingBrandId}`
                : `${API}/brands`;

            const response = await fetch(url, {
                method: editingBrandId ? "PUT" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(brandForm)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to save brand.");
            }

            setShowBrandForm(false);
            setBrandForm(emptyBrand);
            setEditingBrandId(null);
            await fetchBrands();
        } catch (err) {
            alert(err.message);
        }
    };

    const deleteBrand = async (brandId) => {
        if (!window.confirm(
            "Delete this brand and all its processes?"
        )) return;

        try {
            const response = await fetch(`${API}/brands/${brandId}`, {
                method: "DELETE"
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to delete brand.");
            }

            if (selectedBrand?._id === brandId) {
                setSelectedBrand(null);
            }

            await fetchBrands();
        } catch (err) {
            alert(err.message);
        }
    };

    const openAddProcess = (brand) => {
        setSelectedBrand(brand);
        setEditingProcessId(null);
        setProcessForm({
            ...emptyProcess,
            operatingDays: [...emptyProcess.operatingDays],
            minimumStaffingByDay: emptyProcess.minimumStaffingByDay.map(
                item => ({ ...item })
            )
        });
        setShowProcessForm(true);
    };

    const openEditProcess = (brand, process) => {
        setSelectedBrand(brand);
        setEditingProcessId(process._id);
        setProcessForm({
            processName: process.processName,
            processCode: process.processCode,
            operatingDays: [...process.operatingDays],
            minimumStaffingByDay: DAYS.map(day => {
                const existing = process.minimumStaffingByDay.find(
                    item => item.dayOfWeek === day.value
                );

                return {
                    dayOfWeek: day.value,
                    minimumStaff: existing ? existing.minimumStaff : 0
                };
            }),
            holidayPolicy: process.holidayPolicy || "off",
            status: process.status || "active"
        });
        setShowProcessForm(true);
    };

    const toggleOperatingDay = (day) => {
        setProcessForm(prev => ({
            ...prev,
            operatingDays: prev.operatingDays.includes(day)
                ? prev.operatingDays.filter(item => item !== day)
                : [...prev.operatingDays, day].sort((a, b) => a - b)
        }));
    };

    const updateMinimumStaff = (day, value) => {
        setProcessForm(prev => ({
            ...prev,
            minimumStaffingByDay: prev.minimumStaffingByDay.map(item =>
                item.dayOfWeek === day
                    ? {
                        ...item,
                        minimumStaff: value === "" ? 0 : Number(value)
                    }
                    : item
            )
        }));
    };

    const saveProcess = async (e) => {
        e.preventDefault();

        if (!processForm.operatingDays.length) {
            alert("Select at least one operating day.");
            return;
        }

        const url = editingProcessId
            ? `${API}/brands/${selectedBrand._id}/processes/${editingProcessId}`
            : `${API}/brands/${selectedBrand._id}/processes`;

        try {
            const response = await fetch(url, {
                method: editingProcessId ? "PUT" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(processForm)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to save process.");
            }

            setShowProcessForm(false);
            setEditingProcessId(null);
            setProcessForm(emptyProcess);
            await fetchBrands();
        } catch (err) {
            alert(err.message);
        }
    };

    const deleteProcess = async (brandId, processId) => {
        if (!window.confirm("Delete this process?")) return;

        try {
            const response = await fetch(
                `${API}/brands/${brandId}/processes/${processId}`,
                { method: "DELETE" }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to delete process.");
            }

            await fetchBrands();
        } catch (err) {
            alert(err.message);
        }
    };

    if (loading) {
        return <div className="page-loading">Loading brands...</div>;
    }

    return (
        <div className="brands-page">
            <div className="page-heading">
                <div>
                    <h1>Brand Management</h1>
                    <p>Manage brands, processes and their staffing rules.</p>
                </div>

                <button className="primary-btn" onClick={openAddBrand}>
                    <Plus size={17} /> Add Brand
                </button>
            </div>

            {error && <div className="error-message">{error}</div>}

            <div className="brand-summary">
                <div className="summary-card">
                    <Building2 />
                    <div>
                        <strong>{brands.length}</strong>
                        <span>Total Brands</span>
                    </div>
                </div>

                <div className="summary-card">
                    <Settings2 />
                    <div>
                        <strong>
                            {brands.reduce(
                                (total, brand) =>
                                    total + (brand.processes?.length || 0),
                                0
                            )}
                        </strong>
                        <span>Total Processes</span>
                    </div>
                </div>
            </div>

            {brands.length === 0 ? (
                <div className="empty-state">
                    <Building2 size={36} />
                    <h3>No brands added yet</h3>
                    <p>Create your first brand to get started.</p>
                    <button className="primary-btn" onClick={openAddBrand}>
                        <Plus size={16} /> Add Brand
                    </button>
                </div>
            ) : (
                <div className="brand-grid">
                    {brands.map(brand => (
                        <div className="brand-card" key={brand._id}>
                            <div className="brand-card-header">
                                <div className="brand-avatar">
                                    <Building2 size={21} />
                                </div>

                                <div className="brand-title">
                                    <h3>{brand.brandName}</h3>
                                    <span>{brand.brandCode}</span>
                                </div>

                                <span className={`status-badge ${brand.status}`}>
                                    {brand.status}
                                </span>
                            </div>

                            {brand.website && (
                                <p className="brand-website">{brand.website}</p>
                            )}

                            {brand.description && (
                                <p className="brand-description">
                                    {brand.description}
                                </p>
                            )}

                            <div className="process-section">
                                <div className="process-heading">
                                    <h4>Processes</h4>
                                    <span>{brand.processes?.length || 0}</span>
                                </div>

                                {brand.processes?.length ? (
                                    <div className="process-list">
                                        {brand.processes.map(process => (
                                            <div
                                                className="process-item"
                                                key={process._id}
                                            >
                                                <div>
                                                    <strong>{process.processName}</strong>
                                                    <small>{process.processCode}</small>
                                                </div>

                                                <div className="process-actions">
                                                    <button
                                                        title="Edit process"
                                                        onClick={() =>
                                                            openEditProcess(brand, process)
                                                        }
                                                    >
                                                        <Pencil size={15} />
                                                    </button>
                                                    <button
                                                        title="Delete process"
                                                        className="delete-icon"
                                                        onClick={() =>
                                                            deleteProcess(
                                                                brand._id,
                                                                process._id
                                                            )
                                                        }
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="no-processes">
                                        No processes configured.
                                    </p>
                                )}
                            </div>

                            <div className="brand-card-footer">
                                <button
                                    className="secondary-btn"
                                    onClick={() => openAddProcess(brand)}
                                >
                                    <Plus size={15} /> Add Process
                                </button>

                                <div className="brand-actions">
                                    <button
                                        title="Edit brand"
                                        onClick={() => openEditBrand(brand)}
                                    >
                                        <Pencil size={16} />
                                    </button>
                                    <button
                                        title="Delete brand"
                                        className="delete-icon"
                                        onClick={() => deleteBrand(brand._id)}
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {showBrandForm && (
                <div className="modal-overlay">
                    <form className="management-modal" onSubmit={saveBrand}>
                        <div className="modal-heading">
                            <div>
                                <h2>{editingBrandId ? "Edit Brand" : "Add Brand"}</h2>
                                <p>Enter the brand details.</p>
                            </div>
                            <button
                                type="button"
                                className="close-btn"
                                onClick={() => setShowBrandForm(false)}
                            >
                                <X />
                            </button>
                        </div>

                        <div className="modal-form-grid">
                            <div className="form-group">
                                <label>Brand Name *</label>
                                <input
                                    name="brandName"
                                    value={brandForm.brandName}
                                    onChange={handleBrandChange}
                                    placeholder="e.g. FashionKart"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label>Brand Code *</label>
                                <input
                                    name="brandCode"
                                    value={brandForm.brandCode}
                                    onChange={handleBrandChange}
                                    placeholder="e.g. FK001"
                                    required
                                />
                            </div>

                            <div className="form-group full-width">
                                <label>Website</label>
                                <input
                                    name="website"
                                    value={brandForm.website}
                                    onChange={handleBrandChange}
                                    placeholder="https://example.com"
                                />
                            </div>

                            <div className="form-group full-width">
                                <label>Description</label>
                                <textarea
                                    name="description"
                                    value={brandForm.description}
                                    onChange={handleBrandChange}
                                    placeholder="Short description..."
                                    rows="3"
                                />
                            </div>
                        </div>

                        <div className="modal-actions">
                            <button
                                type="button"
                                className="secondary-btn"
                                onClick={() => setShowBrandForm(false)}
                            >
                                Cancel
                            </button>
                            <button type="submit" className="primary-btn">
                                {editingBrandId ? "Save Changes" : "Create Brand"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {showProcessForm && (
                <div className="modal-overlay">
                    <form className="management-modal process-modal" onSubmit={saveProcess}>
                        <div className="modal-heading">
                            <div>
                                <h2>
                                    {editingProcessId ? "Edit Process" : "Add Process"}
                                </h2>
                                <p>Brand: {selectedBrand?.brandName}</p>
                            </div>
                            <button
                                type="button"
                                className="close-btn"
                                onClick={() => setShowProcessForm(false)}
                            >
                                <X />
                            </button>
                        </div>

                        <div className="modal-form-grid">
                            <div className="form-group">
                                <label>Process Name *</label>
                                <input
                                    value={processForm.processName}
                                    onChange={e =>
                                        setProcessForm({
                                            ...processForm,
                                            processName: e.target.value
                                        })
                                    }
                                    placeholder="e.g. Customer Support"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label>Process Code *</label>
                                <input
                                    value={processForm.processCode}
                                    onChange={e =>
                                        setProcessForm({
                                            ...processForm,
                                            processCode: e.target.value
                                        })
                                    }
                                    placeholder="e.g. CS"
                                    required
                                />
                            </div>

                            <div className="form-group full-width">
                                <label>Operating Days *</label>
                                <div className="day-selector">
                                    {DAYS.map(day => (
                                        <button
                                            key={day.value}
                                            type="button"
                                            className={
                                                processForm.operatingDays.includes(day.value)
                                                    ? "day-option selected"
                                                    : "day-option"
                                            }
                                            onClick={() => toggleOperatingDay(day.value)}
                                        >
                                            {day.label}
                                        </button>
                                    ))}
                                </div>
                                <small>Select the days this process operates.</small>
                            </div>

                            <div className="form-group full-width">
                                <label>Minimum Staffing Per Day</label>
                                <div className="staffing-grid">
                                    {DAYS.map(day => (
                                        <div className="staffing-day" key={day.value}>
                                            <label>{day.label}</label>
                                            <input
                                                type="number"
                                                min="0"
                                                step="1"
                                                value={
                                                    processForm.minimumStaffingByDay.find(
                                                        item => item.dayOfWeek === day.value
                                                    )?.minimumStaff ?? 0
                                                }
                                                onChange={e =>
                                                    updateMinimumStaff(
                                                        day.value,
                                                        e.target.value
                                                    )
                                                }
                                            />
                                        </div>
                                    ))}
                                </div>
                                <small>
                                    Set 0 if no minimum coverage is required on that day.
                                </small>
                            </div>

                            <div className="form-group full-width">
                                <label>Public Holiday Policy</label>
                                <select
                                    value={processForm.holidayPolicy}
                                    onChange={e =>
                                        setProcessForm({
                                            ...processForm,
                                            holidayPolicy: e.target.value
                                        })
                                    }
                                >
                                    <option value="off">Process does not operate</option>
                                    <option value="operate">Process operates</option>
                                </select>
                            </div>
                        </div>

                        <div className="modal-actions">
                            <button
                                type="button"
                                className="secondary-btn"
                                onClick={() => setShowProcessForm(false)}
                            >
                                Cancel
                            </button>
                            <button type="submit" className="primary-btn">
                                {editingProcessId ? "Save Changes" : "Create Process"}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

export default Brands;
