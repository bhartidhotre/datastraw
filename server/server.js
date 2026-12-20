
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const connectDB = require("./config/db");
const { validateTestMongoUri } = require("./config/databaseConfig");
const employeeRoutes = require("./routes/employee");
const podRoutes = require("./routes/pod");
const brandRoutes = require("./routes/brand");
const employeeAssignmentRoutes = require("./routes/employeeAssignment");
const availabilityRoutes = require("./routes/availability");
const rosterRoutes = require("./routes/roster");
const dashboardRoutes = require("./routes/dashboard");
const settingsRoutes = require("./routes/settings");
const notificationRoutes = require("./routes/notifications");

const app = express();

if (
    process.argv.includes("--test-db") ||
    process.env.DATABASE_TARGET === "test"
) {
    validateTestMongoUri(process.env.TEST_MONGO_URI);
}

// Middleware
app.use(cors({
    origin: (origin, callback) => {
        const developmentOrigins = process.env.NODE_ENV === "production"
            ? []
            : ["http://localhost:5173", "http://127.0.0.1:5173"];
        const allowedOrigins = [
            ...developmentOrigins,
            process.env.FRONTEND_URL
        ].filter(Boolean);

        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
            return;
        }

        callback(new Error("Origin not allowed by CORS"));
    }
}));

app.use(express.json());

// Routes
app.use("/api/employees", employeeRoutes);
app.use("/api/pods", podRoutes);
app.use("/api/brands", brandRoutes);
app.use("/api/assignments", employeeAssignmentRoutes);
app.use("/api/availability", availabilityRoutes);
app.use("/api/roster", rosterRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/notifications", notificationRoutes);

// Health check API
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Datastraw API is running!"
    });
});

// Start server after database connection
const PORT = process.env.PORT || 5000;

const startServer = async () => {
    await connectDB();

    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
};

startServer();
