
const test = require("node:test");
const assert = require("node:assert/strict");

const { getDatabaseConfig } = require("../config/databaseConfig");

test("default application database rejects reserved production, test, and demo names", context => {
    const originalEnvironment = {
        DATABASE_TARGET: process.env.DATABASE_TARGET,
        MONGO_URI: process.env.MONGO_URI
    };

    context.after(() => {
        if (originalEnvironment.DATABASE_TARGET === undefined) {
            delete process.env.DATABASE_TARGET;
        } else {
            process.env.DATABASE_TARGET = originalEnvironment.DATABASE_TARGET;
        }

        if (originalEnvironment.MONGO_URI === undefined) {
            delete process.env.MONGO_URI;
        } else {
            process.env.MONGO_URI = originalEnvironment.MONGO_URI;
        }
    });

    delete process.env.DATABASE_TARGET;

    for (const databaseName of [
        "datastraw",
        "datastraw_test",
        "datastraw_demo"
    ]) {
        process.env.MONGO_URI =
            `mongodb://127.0.0.1:27017/${databaseName}`;

        assert.throws(
            () => getDatabaseConfig(),
            /must not target reserved production, test, or demo databases/
        );
    }

    process.env.MONGO_URI =
        "mongodb://127.0.0.1:27017/datastraw_app";

    assert.deepEqual(getDatabaseConfig(), {
        uri: "mongodb://127.0.0.1:27017/datastraw_app",
        databaseName: "datastraw_app"
    });
});
