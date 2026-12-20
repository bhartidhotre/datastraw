import { useEffect, useState } from "react";
import { Save, Building2 } from "lucide-react";
import API_BASE_URL from "../config/api";

const API = `${API_BASE_URL}/settings`;

const DEFAULT_DAYS = [
  { label: "Sun", value: 0 },
  { label: "Mon", value: 1 },
  { label: "Tue", value: 2 },
  { label: "Wed", value: 3 },
  { label: "Thu", value: 4 },
  { label: "Fri", value: 5 },
  { label: "Sat", value: 6 }
];

const emptySettings = {
  companyName: "Datastraw",
  defaultOperatingDays: [1, 2, 3, 4, 5, 6],
  defaultWeeklyOffDays: [0],
  defaultHolidayPolicy: "off",
  rosterGenerationPreference: "balanced"
};

const fetchSettings = async () => {
  const response = await fetch(API);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to load settings.");
  }

  return {
    ...emptySettings,
    ...(data.settings || {})
  };
};

function Settings() {
  const [settings, setSettings] = useState(emptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    fetchSettings()
      .then(data => {
        if (active) {
          setSettings(data);
          setError("");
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

  const toggleDay = (field, day) => {
    setSettings(previous => ({
      ...previous,
      [field]: (previous[field] || []).includes(day)
        ? previous[field].filter(value => value !== day)
        : [...(previous[field] || []), day].sort((a, b) => a - b)
    }));
  };

  const saveSettings = async event => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await fetch(API, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings)
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save settings.");
      }

      setSettings({
        ...emptySettings,
        ...(data.settings || {})
      });
      setSuccess("Settings saved successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="page-loading">Loading settings...</div>;
  }

  return (
    <div className="settings-page">
      <div className="page-heading">
        <div>
          <h1>Application Settings</h1>
          <p>Configure company-wide defaults that are not brand-specific.</p>
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      <form className="settings-card" onSubmit={saveSettings}>
        <div className="settings-section-heading">
          <Building2 size={20} />
          <div>
            <h2>Company Defaults</h2>
            <p>These defaults assist configuration and do not replace process rules.</p>
          </div>
        </div>

        <div className="settings-grid">
          <div className="form-group">
            <label>Company Name</label>
            <input
              value={settings.companyName}
              onChange={event =>
                setSettings(previous => ({
                  ...previous,
                  companyName: event.target.value
                }))
              }
              required
            />
          </div>

          <div className="form-group">
            <label>Default Holiday Policy</label>
            <select
              value={settings.defaultHolidayPolicy}
              onChange={event =>
                setSettings(previous => ({
                  ...previous,
                  defaultHolidayPolicy: event.target.value
                }))
              }
            >
              <option value="off">Public holidays off</option>
              <option value="operate">Operate on public holidays</option>
            </select>
          </div>

          <div className="form-group">
            <label>Roster Preference</label>
            <select
              value={settings.rosterGenerationPreference}
              onChange={event =>
                setSettings(previous => ({
                  ...previous,
                  rosterGenerationPreference: event.target.value
                }))
              }
            >
              <option value="balanced">Balance workload</option>
              <option value="primary-first">Prefer primary assignments</option>
            </select>
          </div>
        </div>

        <div className="settings-days">
          <div>
            <label>Default Operating Days</label>
            <div className="weekday-selector">
              {DEFAULT_DAYS.map(day => (
                <button
                  type="button"
                  key={day.value}
                  className={
                    settings.defaultOperatingDays.includes(day.value)
                      ? "selected"
                      : ""
                  }
                  onClick={() =>
                    toggleDay("defaultOperatingDays", day.value)
                  }
                >
                  {day.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label>Default Weekly-Off Days</label>
            <div className="weekday-selector">
              {DEFAULT_DAYS.map(day => (
                <button
                  type="button"
                  key={day.value}
                  className={
                    settings.defaultWeeklyOffDays.includes(day.value)
                      ? "selected"
                      : ""
                  }
                  onClick={() =>
                    toggleDay("defaultWeeklyOffDays", day.value)
                  }
                >
                  {day.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="settings-actions">
          <button className="primary-btn" type="submit" disabled={saving}>
            <Save size={16} />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default Settings;
