
import { useEffect, useState } from "react";

import {
  LayoutDashboard,
  Users,
  Network,
  Store,
  CalendarDays,
  CalendarCheck,
  Settings,
  Menu,
  Bell,
  ClipboardList
} from "lucide-react";

import Employees from "./pages/Employees";
import Pods from "./pages/Pods";
import Brands from "./pages/Brands";
import Assignments from "./pages/Assignments";
import Availability from "./pages/Availability";
import Roster from "./pages/Roster";
import Dashboard from "./pages/Dashboard";
import SettingsPage from "./pages/Settings";
import API_BASE_URL from "./config/api";

import "./App.css";

const fetchNotifications = async () => {
  const response = await fetch(`${API_BASE_URL}/notifications`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to load notifications.");
  }

  return {
    notifications: Array.isArray(data.notifications) ? data.notifications : [],
    unreadCount: Number(data.unreadCount) || 0
  };
};

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);

  const loadNotifications = async () => {
    try {
      const data = await fetchNotifications();
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      setNotifications([]);
      setUnreadCount(0);
    }
  };

  useEffect(() => {
    let active = true;

    fetchNotifications()
      .then(data => {
        if (active) {
          setNotifications(data.notifications);
          setUnreadCount(data.unreadCount);
        }
      })
      .catch(() => {
        if (active) {
          setNotifications([]);
          setUnreadCount(0);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const markNotificationRead = async id => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/notifications/${id}/read`,
        { method: "PUT" }
      );

      if (response.ok) {
        await loadNotifications();
      }
    } catch {
      // Keep the current notification list visible if the request fails.
    }
  };

  const markAllRead = async () => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/notifications/read-all`,
        { method: "PUT" }
      );

      if (response.ok) {
        await loadNotifications();
      }
    } catch {
      // Keep the current notification list visible if the request fails.
    }
  };

  const menuItems = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Employees", icon: Users },
    { name: "Pods", icon: Network },
    { name: "Brands", icon: Store },
    { name: "Assignments", icon: ClipboardList },
    { name: "Availability", icon: CalendarDays },
    { name: "Roster", icon: CalendarCheck },
    { name: "Settings", icon: Settings }
  ];


  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="brand-logo">
          <CalendarCheck size={28} />
          <h2>Datastraw</h2>
        </div>

        <p className="menu-heading">MAIN MENU</p>

        <nav>
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                className={`nav-item ${activePage === item.name ? "active" : ""
                  }`}
                onClick={() => setActivePage(item.name)}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          Smart Roster Management
          <br />
          <span>Datastraw v1.0</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="page-title">
            <Menu size={22} />
            <h2>{activePage}</h2>
          </div>

          <div className="admin-profile">
            <button
              className="notification-bell"
              type="button"
              onClick={() => setShowNotifications(previous => !previous)}
              aria-label="Notifications"
            >
              <Bell size={20} />
              {unreadCount > 0 && (
                <span className="notification-count">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>
            <span>Admin</span>

            {showNotifications && (
              <div className="notification-panel">
                <div className="notification-panel-heading">
                  <strong>Notifications</strong>
                  {notifications.length > 0 && (
                    <button type="button" onClick={markAllRead}>
                      Mark all read
                    </button>
                  )}
                </div>

                {notifications.length === 0 ? (
                  <div className="notification-empty">
                    No notifications
                  </div>
                ) : (
                  <div className="notification-list">
                    {notifications.map(notification => (
                      <button
                        type="button"
                        key={notification._id}
                        className={
                          notification.read
                            ? "notification-item read"
                            : "notification-item"
                        }
                        onClick={() =>
                          !notification.read &&
                          markNotificationRead(notification._id)
                        }
                      >
                        <strong>{notification.title}</strong>
                        <span>{notification.message}</span>
                        <small>
                          {new Date(notification.createdAt).toLocaleString()}
                        </small>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <section className="content-area">
          {activePage === "Employees" ? (
            <Employees />
          ) : activePage === "Pods" ? (
            <Pods />
          ) : activePage === "Brands" ? (
            <Brands />
          ) : activePage === "Assignments" ? (
            <Assignments />
          ) : activePage === "Availability" ? (
            <Availability />
            ) : activePage === "Roster" ? (
  <Roster />
          ) : activePage === "Settings" ? (
            <SettingsPage />
          ) : activePage === "Dashboard" ? (
            <Dashboard onNavigate={setActivePage} />
          ) : (
            <div className="dashboard-card">
              <h3>{activePage}</h3>
              <p>
                This module is under development. It will be available soon.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
