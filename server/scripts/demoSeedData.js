const mongoose = require("mongoose");

const EMPLOYEE_COUNT = 40;
const POD_COUNT = 5;

const processBlueprints = [
    { brand: 0, name: "Customer Support", code: "CS", days: [1, 2, 3, 4, 5, 6], staff: 2, saturdayStaff: 1, primary: 3, backup: 1 },
    { brand: 0, name: "Abandoned Cart Conversion", code: "ACC", days: [1, 2, 3, 4, 5], staff: 1, primary: 1, backup: 0 },
    { brand: 1, name: "Customer Support", code: "CS", days: [0, 1, 2, 3, 4, 5, 6], staff: 2, sundayStaff: 1, primary: 2, backup: 1 },
    { brand: 1, name: "NDR", code: "NDR", days: [1, 2, 3, 4, 5], staff: 1, primary: 1, backup: 1 },
    { brand: 2, name: "Customer Support", code: "CS", days: [1, 2, 3, 4, 5, 6], staff: 2, saturdayStaff: 1, primary: 2, backup: 1 },
    { brand: 2, name: "Retention", code: "RET", days: [0, 2, 4, 6], staff: 1, sundayStaff: 1, holidayPolicy: "operate", primary: 2, backup: 0 },
    { brand: 3, name: "Customer Support", code: "CS", days: [0, 1, 2, 3, 4, 5, 6], staff: 2, sundayStaff: 1, primary: 2, backup: 1 },
    { brand: 3, name: "Abandoned Cart Conversion", code: "ACC", days: [1, 2, 3, 4, 5, 6], staff: 1, primary: 2, backup: 0 },
    { brand: 4, name: "Order Management", code: "OM", days: [1, 2, 3, 4, 5], staff: 2, primary: 2, backup: 1 },
    { brand: 4, name: "Retention", code: "RET", days: [1, 3, 5], staff: 1, primary: 1, backup: 1 },
    { brand: 5, name: "Customer Support", code: "CS", days: [1, 2, 3, 4, 5, 6], staff: 2, saturdayStaff: 1, primary: 2, backup: 1 },
    { brand: 5, name: "NDR", code: "NDR", days: [1, 2, 3, 4, 5], staff: 1, holidayPolicy: "operate", primary: 2, backup: 0 },
    { brand: 6, name: "Customer Support", code: "CS", days: [0, 1, 2, 3, 4, 5, 6], staff: 3, sundayStaff: 2, primary: 3, backup: 1 },
    { brand: 6, name: "Order Management", code: "OM", days: [1, 2, 3, 4, 5, 6], staff: 2, saturdayStaff: 1, primary: 2, backup: 1 },
    { brand: 7, name: "Customer Support", code: "CS", days: [1, 2, 3, 4, 5], staff: 1, primary: 2, backup: 0 },
    { brand: 8, name: "Customer Support", code: "CS", days: [1, 2, 3, 4, 5, 6], staff: 1, saturdayStaff: 1, primary: 2, backup: 1 },
    { brand: 9, name: "Retention", code: "RET", days: [0, 1, 2, 3, 4, 5, 6], staff: 1, sundayStaff: 1, holidayPolicy: "operate", primary: 2, backup: 1 }
];

const brandBlueprints = [
    ["FashionKart", "FK"],
    ["UrbanStyle", "US"],
    ["BeautyBliss", "BB"],
    ["FitFuel", "FF"],
    ["HomeNest", "HN"],
    ["TechNova", "TN"],
    ["DailyFresh", "DF"],
    ["GlowCare", "GC"],
    ["TrendHive", "TH"],
    ["PureLiving", "PL"]
];

const getStaffing = blueprint =>
    blueprint.days.map(day => ({
        dayOfWeek: day,
        minimumStaff:
            day === 0 && blueprint.sundayStaff !== undefined
                ? blueprint.sundayStaff
                : day === 6 && blueprint.saturdayStaff !== undefined
                    ? blueprint.saturdayStaff
                    : blueprint.staff
    }));

const getFirstDateWithEligibleAssignment = ({
    month,
    process,
    assignments,
    availabilities,
    timeOffs,
    holidays
}) => {
    const [year, monthNumber] = month.split("-").map(Number);
    const daysInMonth = new Date(
        Date.UTC(year, monthNumber, 0)
    ).getUTCDate();
    const processAssignments =
        assignments.filter(item =>
            String(item.brandProcessId) === String(process._id)
        );

    for (let day = 1; day <= daysInMonth; day++) {
        const date = `${month}-${String(day).padStart(2, "0")}`;
        const dayOfWeek = new Date(
            `${date}T00:00:00.000Z`
        ).getUTCDay();

        if (!(process.operatingDays || []).includes(dayOfWeek)) continue;
        if (
            process.holidayPolicy === "off" &&
            holidays.some(holiday => holiday.date === date)
        ) {
            continue;
        }

        const assignment = processAssignments.find(item => {
            const availability = availabilities.find(
                record =>
                    String(record.employeeId) === String(item.employeeId)
            );
            const weeklyOffDays = availability?.weeklyOffDays || [];

            if (weeklyOffDays.includes(dayOfWeek)) return false;

            return !timeOffs.some(
                timeOff =>
                    String(timeOff.employeeId) === String(item.employeeId) &&
                    timeOff.status === "approved" &&
                    timeOff.startDate <= date &&
                    timeOff.endDate >= date
            );
        });

        if (assignment) return { date, assignment, dayOfWeek };
    }

    throw new Error(
        `No eligible demo assignment found for ${process.processName} in ${month}.`
    );
};

const buildSeedData = () => {
    const employeeIds = Array.from(
        { length: EMPLOYEE_COUNT },
        () => new mongoose.Types.ObjectId()
    );
    const podIds = Array.from(
        { length: POD_COUNT },
        () => new mongoose.Types.ObjectId()
    );
    const brandIds = brandBlueprints.map(
        () => new mongoose.Types.ObjectId()
    );

    const pods = podIds.map((podId, index) => ({
        _id: podId,
        podName: `Demo ${["North", "South", "East", "West", "Central"][index]} Operations`,
        podCode: `DEMO-POD-${String(index + 1).padStart(2, "0")}`,
        podLead: employeeIds[index * 8],
        description: "Datastraw fictional demo team.",
        status: "active"
    }));

    const employees = employeeIds.map((employeeId, index) => ({
        _id: employeeId,
        employeeCode: `DEMO-EMP-${String(index + 1).padStart(3, "0")}`,
        name: `Demo Employee ${String(index + 1).padStart(2, "0")}`,
        email: `demo.employee.${String(index + 1).padStart(2, "0")}@example.test`,
        podId: podIds[Math.floor(index / 8)],
        status: "active"
    }));

    const brands = brandBlueprints.map(([brandName, code], index) => ({
        _id: brandIds[index],
        brandName: `Demo ${brandName}`,
        brandCode: `DEMO-${code}`,
        website: `https://${brandName.toLowerCase()}.example`,
        description: "Fictional Datastraw demo brand.",
        status: "active"
    }));

    const processes = processBlueprints.map(blueprint => ({
        _id: new mongoose.Types.ObjectId(),
        brandId: brandIds[blueprint.brand],
        processName: blueprint.name,
        processCode: blueprint.code,
        operatingDays: blueprint.days,
        minimumStaffingByDay: getStaffing(blueprint),
        holidayPolicy: blueprint.holidayPolicy || "off",
        status: "active"
    }));

    let employeeCursor = 0;
    const assignments = [];
    const processAssignmentIds = new Map();

    processes.forEach((process, index) => {
        const blueprint = processBlueprints[index];
        const assignmentIds = [];
        const selectedEmployees = new Set();
        const addAssignment = assignmentType => {
            while (selectedEmployees.has(employeeCursor % employeeIds.length)) {
                employeeCursor++;
            }

            const employeeId = employeeIds[employeeCursor % employeeIds.length];
            employeeCursor++;
            selectedEmployees.add((employeeCursor - 1) % employeeIds.length);

            const assignment = {
                _id: new mongoose.Types.ObjectId(),
                employeeId,
                brandId: process.brandId,
                brandProcessId: process._id,
                assignmentType,
                status: "active"
            };

            assignments.push(assignment);
            assignmentIds.push(assignment);
        };

        for (let count = 0; count < blueprint.primary; count++) {
            addAssignment("primary");
        }

        for (let count = 0; count < blueprint.backup; count++) {
            addAssignment("backup");
        }

        processAssignmentIds.set(String(process._id), assignmentIds);
    });

    const weeklyOffOptions = [
        [0],
        [0],
        [2],
        [3],
        [4],
        [5],
        [6],
        [0],
        [1],
        [0, 3]
    ];
    const availabilities = employees.map((employee, index) => ({
        _id: new mongoose.Types.ObjectId(),
        employeeId: employee._id,
        weeklyOffDays: weeklyOffOptions[index % weeklyOffOptions.length]
    }));

    const timeOffs = [];
    const addTimeOff = (employeeId, type, startDate, endDate, status, reason) => {
        timeOffs.push({
            _id: new mongoose.Types.ObjectId(),
            employeeId,
            type,
            startDate,
            endDate,
            status,
            reason
        });
    };

    addTimeOff(employeeIds[0], "leave", "2099-02-09", "2099-02-10", "approved", "Planned personal leave.");
    addTimeOff(employeeIds[4], "leave", "2099-02-09", "2099-02-10", "approved", "Approved leave for the single-resource process scenario.");
    addTimeOff(employeeIds[5], "leave", "2099-02-11", "2099-02-11", "approved", "Approved leave for the authorized-backup scenario.");
    addTimeOff(employeeIds[1], "leave", "2099-02-18", "2099-02-19", "pending", "Pending leave request.");
    addTimeOff(employeeIds[2], "leave", "2099-02-20", "2099-02-20", "rejected", "Rejected leave request.");
    addTimeOff(employeeIds[3], "compOff", "2099-02-21", "2099-02-21", "approved", "Approved comp-off.");
    const allUnavailableProcess = processes[16];
    const unavailableAssignments =
        processAssignmentIds.get(String(allUnavailableProcess._id)) || [];
    const unavailableEmployeeIds = new Set();

    unavailableAssignments.forEach(assignment => {
        const employeeId = String(assignment.employeeId);
        if (!unavailableEmployeeIds.has(employeeId)) {
            unavailableEmployeeIds.add(employeeId);
            addTimeOff(
                assignment.employeeId,
                "leave",
                "2099-02-28",
                "2099-02-28",
                "approved",
                "Approved leave for the demo coverage scenario."
            );
        }
    });

    const holidays = [
        {
            _id: new mongoose.Types.ObjectId(),
            holidayName: "Demo New Year Holiday",
            date: "2099-02-01",
            description: "Fictional test holiday."
        },
        {
            _id: new mongoose.Types.ObjectId(),
            holidayName: "Demo Mid-February Holiday",
            date: "2099-02-14",
            description: "Fictional test holiday."
        },
        {
            _id: new mongoose.Types.ObjectId(),
            holidayName: "Demo Late-February Holiday",
            date: "2099-02-21",
            description: "Fictional test holiday."
        }
    ];

    const rosterMonth = "2099-02";
    const demoProcess = processes[0];
    const demoEntryScenario = getFirstDateWithEligibleAssignment({
        month: rosterMonth,
        process: demoProcess,
        assignments,
        availabilities,
        timeOffs,
        holidays
    });
    const demoEntryStaffing = demoProcess.minimumStaffingByDay.find(
        item => item.dayOfWeek === demoEntryScenario.dayOfWeek
    );
    const rosterEntries = [{
        _id: new mongoose.Types.ObjectId(),
        date: demoEntryScenario.date,
        month: rosterMonth,
        employeeId: demoEntryScenario.assignment.employeeId,
        brandId: demoProcess.brandId,
        brandProcessId: demoProcess._id,
        assignmentType: demoEntryScenario.assignment.assignmentType,
        source: "generated",
        conflictStatus: "clear",
        conflictReason: "",
        revalidatedAt: null
    }];
    const rosterGaps = [{
        _id: new mongoose.Types.ObjectId(),
        date: demoEntryScenario.date,
        month: rosterMonth,
        brandId: demoProcess.brandId,
        brandProcessId: demoProcess._id,
        requiredStaff: demoEntryStaffing.minimumStaff,
        assignedStaff: 1,
        missingStaff: Math.max(0, demoEntryStaffing.minimumStaff - 1),
        reason: "Demo coverage is partially staffed; add another authorized employee."
    }];

    const unavailableStaffingProcess = processes[16];
    const unavailableDate = "2099-02-28";
    const unavailableDayOfWeek = new Date(
        `${unavailableDate}T00:00:00.000Z`
    ).getUTCDay();
    const unavailableStaffing =
        unavailableStaffingProcess.minimumStaffingByDay.find(
            item => item.dayOfWeek === unavailableDayOfWeek
        );
    rosterGaps.push({
        _id: new mongoose.Types.ObjectId(),
        date: unavailableDate,
        month: rosterMonth,
        brandId: unavailableStaffingProcess.brandId,
        brandProcessId: unavailableStaffingProcess._id,
        requiredStaff: unavailableStaffing.minimumStaff,
        assignedStaff: 0,
        missingStaff: unavailableStaffing.minimumStaff,
        reason: "All authorized demo employees are on approved leave."
    });

    const documents = {
        Pod: pods,
        Employee: employees,
        Brand: brands,
        BrandProcess: processes,
        EmployeeAssignment: assignments,
        EmployeeAvailability: availabilities,
        EmployeeTimeOff: timeOffs,
        CompanyHoliday: holidays,
        RosterEntry: rosterEntries,
        RosterGap: rosterGaps
    };

    return {
        documents,
        counts: Object.entries(documents)
            .filter(([, records]) => Array.isArray(records))
            .map(([modelName, records]) => ({ modelName, count: records.length }))
    };
};

module.exports = {
    EMPLOYEE_COUNT,
    POD_COUNT,
    processBlueprints,
    brandBlueprints,
    buildSeedData
};
