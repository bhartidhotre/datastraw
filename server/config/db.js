
const mongoose = require("mongoose");
const {
    getDatabaseConfig
} = require("./databaseConfig");

const connectDB = async () => {
    try {
        const { uri, databaseName } = getDatabaseConfig();
        await mongoose.connect(uri);

        if (databaseName && mongoose.connection.name !== databaseName) {
            throw new Error("Connected MongoDB database did not match the selected target.");
        }

        console.log("MongoDB connected successfully!");
    } catch (error) {
        console.error("MongoDB connection failed:", error.message);
        process.exit(1);
    }
};

module.exports = connectDB;
