require("dotenv").config({
    path: require("path").resolve(__dirname, "..", ".env")
});

const mongoose = require("mongoose");

const {
    DEMO_DATABASE_NAME,
    validateDemoMongoUri
} = require("../config/databaseConfig");
const DemoManifest = require("../models/DemoManifest");
const Employee = require("../models/Employee");
const Pod = require("../models/Pod");
const Brand = require("../models/Brand");
const BrandProcess = require("../models/BrandProcess");
const EmployeeAssignment = require("../models/EmployeeAssignment");
const EmployeeAvailability = require("../models/EmployeeAvailability");
const EmployeeTimeOff = require("../models/EmployeeTimeOff");
const CompanyHoliday = require("../models/CompanyHoliday");
const RosterEntry = require("../models/RosterEntry");
const RosterGap = require("../models/RosterGap");
const { buildSeedData } = require("./demoSeedData");

const MANIFEST_KEY = "datastraw-demo-data-v1";

const models = {
    DemoManifest,
    Employee,
    Pod,
    Brand,
    BrandProcess,
    EmployeeAssignment,
    EmployeeAvailability,
    EmployeeTimeOff,
    CompanyHoliday,
    RosterEntry,
    RosterGap
};

const assertConnectedToDemoDatabase = () => {
    if (mongoose.connection.name !== DEMO_DATABASE_NAME) {
        throw new Error(
            `Connected database must be ${DEMO_DATABASE_NAME}; no seed data was written.`
        );
    }
};

const ensureDemoDatabaseIsEmpty = async () => {
    const collections = await mongoose.connection.db
        .listCollections({}, { nameOnly: true })
        .toArray();

    if (collections.length > 0) {
        throw new Error(
            `${DEMO_DATABASE_NAME} is not empty. Seeding stopped without changing existing data.`
        );
    }
};

const ensureNoDemoKeyCollisions = async documents => {
    const employees = documents.Employee;
    const pods = documents.Pod;
    const brands = documents.Brand;
    const holidays = documents.CompanyHoliday;

    const [employeeCollision, podCollision, brandCollision, holidayCollision] =
        await Promise.all([
            Employee.findOne({
                $or: [
                    {
                        employeeCode: {
                            $in: employees.map(item => item.employeeCode)
                        }
                    },
                    { email: { $in: employees.map(item => item.email) } }
                ]
            }).select("_id"),
            Pod.findOne({
                $or: [
                    { podCode: { $in: pods.map(item => item.podCode) } },
                    { podName: { $in: pods.map(item => item.podName) } }
                ]
            }).select("_id"),
            Brand.findOne({
                brandCode: { $in: brands.map(item => item.brandCode) }
            }).select("_id"),
            CompanyHoliday.findOne({
                date: { $in: holidays.map(item => item.date) }
            }).select("_id")
        ]);

    if (employeeCollision || podCollision || brandCollision || holidayCollision) {
        throw new Error(
            "A demo employee, pod, brand code, or holiday date already exists without this manifest. Seeding stopped to preserve existing records."
        );
    }
};

const seedDemo = async () => {
    const { uri, databaseName } =
        validateDemoMongoUri(process.env.DEMO_MONGO_URI);
    await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 15000,
        autoIndex: false,
        autoCreate: false
    });
    assertConnectedToDemoDatabase();
    if (mongoose.connection.name !== databaseName) {
        throw new Error("Connected database does not match DEMO_MONGO_URI.");
    }
    await ensureDemoDatabaseIsEmpty();

    const { documents, counts } = buildSeedData();
    await ensureNoDemoKeyCollisions(documents);

    const records = Object.entries(documents).flatMap(
        ([modelName, modelDocuments]) =>
            modelDocuments.map(document => ({
                modelName,
                documentId: document._id
            }))
    );

    const manifest = await DemoManifest.create({
        manifestKey: MANIFEST_KEY,
        status: "seeding",
        records,
        counts
    });

    const insertOrder = [
        "Pod",
        "Employee",
        "Brand",
        "BrandProcess",
        "EmployeeAssignment",
        "EmployeeAvailability",
        "EmployeeTimeOff",
        "CompanyHoliday",
        "RosterEntry",
        "RosterGap"
    ];

    for (const modelName of insertOrder) {
        await models[modelName].insertMany(documents[modelName]);
    }

    await Promise.all(
        Object.values(models).map(model => model.createIndexes())
    );

    for (const [modelName, ids] of Object.entries(
        records.reduce((result, record) => {
            if (!result[record.modelName]) result[record.modelName] = [];
            result[record.modelName].push(record.documentId);
            return result;
        }, {})
    )) {
        const insertedCount = await models[modelName].countDocuments({
            _id: { $in: ids }
        });

        if (insertedCount !== ids.length) {
            throw new Error(
                `Seed verification failed for ${modelName}; manifest retained for a safe, ID-scoped recovery.`
            );
        }
    }

    manifest.status = "complete";
    await manifest.save();

    console.log(`Demo data created in ${DEMO_DATABASE_NAME}.`);
    counts.forEach(({ modelName, count }) => {
        console.log(`${modelName}: ${count}`);
    });
    console.log(`Demo roster month: 2099-02.`);
};

seedDemo()
    .catch(error => {
        console.error(`Demo seed failed: ${error.message}`);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
