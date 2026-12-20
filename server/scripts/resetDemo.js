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

const MANIFEST_KEY = "datastraw-demo-data-v1";
const deletionOrder = [
    "RosterGap",
    "RosterEntry",
    "EmployeeAssignment",
    "EmployeeTimeOff",
    "EmployeeAvailability",
    "CompanyHoliday",
    "BrandProcess",
    "Employee",
    "Brand",
    "Pod"
];
const models = {
    RosterGap,
    RosterEntry,
    EmployeeAssignment,
    EmployeeTimeOff,
    EmployeeAvailability,
    CompanyHoliday,
    BrandProcess,
    Employee,
    Brand,
    Pod
};

const resetDemo = async () => {
    if (!process.argv.includes("--confirm-demo-reset")) {
        throw new Error(
            "Reset is destructive. Review the manifest and rerun with --confirm-demo-reset only after explicit approval."
        );
    }

    const { uri } = validateDemoMongoUri(process.env.DEMO_MONGO_URI);
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });

    if (mongoose.connection.name !== DEMO_DATABASE_NAME) {
        throw new Error(
            `Connected database must be ${DEMO_DATABASE_NAME}; reset was refused.`
        );
    }

    const manifest = await DemoManifest.findOne({
        manifestKey: MANIFEST_KEY
    });

    if (!manifest) {
        console.log(
            `No demo manifest exists in ${DEMO_DATABASE_NAME}; no documents were deleted.`
        );
        return;
    }

    const idsByModel = new Map();
    manifest.records.forEach(record => {
        if (!models[record.modelName]) {
            throw new Error(
                `Manifest contains an unsupported model (${record.modelName}); reset was refused.`
            );
        }

        if (!idsByModel.has(record.modelName)) {
            idsByModel.set(record.modelName, []);
        }
        idsByModel.get(record.modelName).push(record.documentId);
    });

    const employeeIds = idsByModel.get("Employee") || [];
    const brandIds = idsByModel.get("Brand") || [];
    const processIds = idsByModel.get("BrandProcess") || [];
    const dependentRecords = [];
    const [rosterEntries, rosterGaps] = await Promise.all([
        RosterEntry.find({
            $or: [
                { employeeId: { $in: employeeIds } },
                { brandId: { $in: brandIds } },
                { brandProcessId: { $in: processIds } }
            ]
        }).select("_id"),
        RosterGap.find({
            $or: [
                { brandId: { $in: brandIds } },
                { brandProcessId: { $in: processIds } }
            ]
        }).select("_id")
    ]);

    rosterEntries.forEach(entry =>
        dependentRecords.push({
            modelName: "RosterEntry",
            documentId: entry._id
        })
    );
    rosterGaps.forEach(gap =>
        dependentRecords.push({
            modelName: "RosterGap",
            documentId: gap._id
        })
    );

    const manifestRecordIds = new Set(
        manifest.records.map(
            record => `${record.modelName}:${String(record.documentId)}`
        )
    );
    dependentRecords.forEach(record => {
        const key = `${record.modelName}:${String(record.documentId)}`;
        if (!manifestRecordIds.has(key)) {
            manifest.records.push(record);
            manifestRecordIds.add(key);
        }
    });

    if (dependentRecords.length > 0) {
        await manifest.save();
    }

    dependentRecords.forEach(record => {
        if (!idsByModel.has(record.modelName)) {
            idsByModel.set(record.modelName, []);
        }
        const modelIds = idsByModel.get(record.modelName);
        if (
            !modelIds.some(id => String(id) === String(record.documentId))
        ) {
            modelIds.push(record.documentId);
        }
    });

    for (const modelName of deletionOrder) {
        const ids = idsByModel.get(modelName) || [];
        if (ids.length === 0) continue;

        const result = await models[modelName].deleteMany({
            _id: { $in: ids }
        });
        console.log(`${modelName}: deleted ${result.deletedCount}`);
    }

    await DemoManifest.deleteOne({
        _id: manifest._id,
        manifestKey: MANIFEST_KEY
    });

    console.log(`Manifest removed from ${DEMO_DATABASE_NAME}.`);
};

resetDemo()
    .catch(error => {
        console.error(`Demo reset failed: ${error.message}`);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
