import { useEffect, useMemo, useState } from "react";
import {
  Users,
  Network,
  Store,
  CalendarCheck,
  ClipboardList,
  AlertTriangle,
  CalendarDays,
  UserCheck
} from "lucide-react";
import API_BASE_URL from "../config/api";

const API = API_BASE_URL;

const currentMonth = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

const fetchDashboard = async selectedMonth => {
  const response = await fetch(
    `${API}/dashboard?month=${selectedMonth}`
  );
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Unable to load dashboard.");
  }

  return result;
};

function Dashboard({ onNavigate }) {
  const [month, setMonth] = useState(currentMonth());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async (selectedMonth = month) => {
    try {
      setLoading(true);
      setError("");
      setData(await fetchDashboard(selectedMonth));
    } catch (err) {
      setError(err.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    fetchDashboard(month)
      .then(result => {
        if (active) {
          setData(result);
          setError("");
        }
      })
      .catch(err => {
        if (active) {
          setError(err.message);
          setData(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [month]);

  const stats = useMemo(() => {
    if (!data?.stats) return [];

    return [
      { title: "Total Employees", value: data.stats.totalEmployees, icon: Users },
      { title: "Active Employees", value: data.stats.activeEmployees, icon: UserCheck },
      { title: "Inactive Employees", value: data.stats.inactiveEmployees, icon: Users },
      { title: "Pods", value: data.stats.totalPods, icon: Network },
      { title: "Brands", value: data.stats.totalBrands, icon: Store },
      { title: "Processes", value: data.stats.totalProcesses, icon: ClipboardList },
      { title: "Assignments", value: data.stats.activeAssignments, icon: CalendarCheck },
      { title: "Roster Entries", value: data.stats.totalRosterEntries, icon: CalendarDays },
      { title: "Coverage Gaps", value: data.stats.coverageGaps, icon: AlertTriangle },
      { title: "Unresolved Conflicts", value: data.stats.unresolvedConflicts, icon: AlertTriangle },
      { title: "Employees on Leave", value: data.stats.employeesOnLeave, icon: CalendarDays }
    ];
  }, [data]);

  if (loading) {
    return <div className="page-loading">Loading dashboard...</div>;
  }

  if (error) {
    return (
      <div className="dashboard-card">
        <h3>Unable to load dashboard</h3>
        <p>{error}</p>
        <button className="primary-button" onClick={() => loadDashboard(month)}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <div className="welcome-section">
        <div>
          <h1>Welcome to Datastraw</h1>
          <p>Manage employees, brands, availability and monthly rosters.</p>
        </div>
        <input
          className="dashboard-month"
          type="month"
          value={month}
          onChange={event => {
            setLoading(true);
            setError("");
            setMonth(event.target.value);
          }}
        />
      </div>

      <div className="stats-grid dashboard-stats-grid">
        {stats.map(stat => {
          const Icon = stat.icon;
          return (
            <div className="stat-card" key={stat.title}>
              <div className="stat-icon">
                <Icon size={23} />
              </div>
              <div>
                <p>{stat.title}</p>
                <h2>{Number.isFinite(Number(stat.value)) ? stat.value : 0}</h2>
              </div>
            </div>
          );
        })}
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-card">
          <h3>Pod Distribution</h3>
          {(data?.podDistribution || []).length === 0 ? (
            <p>No pod records found.</p>
          ) : (
            <div className="distribution-list">
              {data.podDistribution.map(item => (
                <div className="distribution-row" key={item.name}>
                  <span>{item.name}</span>
                  <strong>{item.count}</strong>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="dashboard-card">
          <h3>Brand Roster Distribution</h3>
          {(data?.brandDistribution || []).length === 0 ? (
            <p>No brand records found.</p>
          ) : (
            <div className="distribution-list">
              {data.brandDistribution.map(item => (
                <div className="distribution-row" key={item.name}>
                  <span>{item.name}</span>
                  <strong>{item.count}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="dashboard-card roster-card">
        <h3>Monthly Roster</h3>
        <p>
          {month
            ? `Review roster data for ${month}.`
            : "No monthly roster is available yet."}
        </p>
        <button
          className="primary-button"
          onClick={() => onNavigate("Roster")}
        >
          <CalendarCheck size={17} />
          Manage Roster
        </button>
      </div>
    </div>
  );
}

export default Dashboard;
