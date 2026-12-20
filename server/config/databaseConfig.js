
const TEST_DATABASE_NAME = "datastraw_test";
const DEMO_DATABASE_NAME = "datastraw_demo";

const RESERVED_APPLICATION_DATABASES = new Set([
    "datastraw",
    TEST_DATABASE_NAME,
    DEMO_DATABASE_NAME
]);

const getMongoDatabaseName = uri => {
    let parsedUri;

    try {
        parsedUri = new URL(uri);
    } catch {
        throw new Error("MongoDB connection URI is invalid.");
    }

    if (!["mongodb:", "mongodb+srv:"].includes(parsedUri.protocol)) {
        throw new Error("MongoDB connection URI must use mongodb or mongodb+srv.");
    }

    const databasePath = decodeURIComponent(
        parsedUri.pathname.replace(/^\/+/, "")
    );
    const databaseName = databasePath.split("/")[0];

    if (!databaseName) {
        throw new Error("MongoDB connection URI must specify a database name.");
    }

    return databaseName;
};

const validateTestMongoUri = uri => {
    if (!uri || typeof uri !== "string") {
        throw new Error("TEST_MONGO_URI must be configured for the test database.");
    }

    const databaseName = getMongoDatabaseName(uri);

    if (databaseName !== TEST_DATABASE_NAME) {
        throw new Error(
            `TEST_MONGO_URI must target the ${TEST_DATABASE_NAME} database.`
        );
    }

    return { uri, databaseName };
};

const validateDemoMongoUri = uri => {
    if (!uri || typeof uri !== "string") {
        throw new Error("DEMO_MONGO_URI must be configured for demo database.");
    }

    const databaseName = getMongoDatabaseName(uri);

    if (databaseName !== DEMO_DATABASE_NAME) {
        throw new Error(
            `DEMO_MONGO_URI must target the ${DEMO_DATABASE_NAME} database.`
        );
    }

    return { uri, databaseName };
};

const getDatabaseConfig = () => {
    const useTestDatabase =
        process.env.DATABASE_TARGET === "test" ||
        process.argv.includes("--test-db");

    const useDemoDatabase =
        process.env.DATABASE_TARGET === "demo";

    if (useTestDatabase) {
        return validateTestMongoUri(process.env.TEST_MONGO_URI);
    }

    if (useDemoDatabase) {
        return validateDemoMongoUri(process.env.DEMO_MONGO_URI);
    }

    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI must be configured for the default database.");
    }

    const databaseName = getMongoDatabaseName(process.env.MONGO_URI);

    if (RESERVED_APPLICATION_DATABASES.has(databaseName)) {
        throw new Error(
            "MONGO_URI must not target reserved production, test, or demo databases."
        );
    }

    return {
        uri: process.env.MONGO_URI,
        databaseName
    };
};

module.exports = {
    TEST_DATABASE_NAME,
    DEMO_DATABASE_NAME,
    getMongoDatabaseName,
    validateTestMongoUri,
    validateDemoMongoUri,
    getDatabaseConfig
};
