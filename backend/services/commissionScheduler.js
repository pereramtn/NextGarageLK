
const cron = require("node-cron");

const {
    generateWeeklyCommissionInvoices
} = require("../controllers/commissionInvoiceController");

const {
    checkOverdueCommissionInvoices
} = require("./commissionSuspensionService");

let schedulerStarted = false;


// =====================================
// GENERATE WEEKLY COMMISSION INVOICES
// =====================================

const runWeeklyInvoiceGeneration = async () => {
    try {
        console.log("Checking weekly commission invoices...");

        const result = await generateWeeklyCommissionInvoices();

        console.log(
            `Weekly invoice generation completed. Generated: ${result.count}`
        );
    } catch (error) {
        console.error(
            "Weekly commission invoice generation failed:",
            error
        );
    }
};


// =====================================
// CHECK OVERDUE COMMISSION INVOICES
// =====================================

const runOverdueCommissionCheck = async () => {
    try {
        console.log("Checking overdue commission invoices...");

        const result = await checkOverdueCommissionInvoices();

        console.log(
            `Overdue commission check completed. ` +
            `Overdue invoices: ${result.overdueInvoiceCount}, ` +
            `Suspended providers: ${result.suspendedProviderCount}`
        );
    } catch (error) {
        console.error(
            "Overdue commission check failed:",
            error
        );
    }
};


// =====================================
// START COMMISSION SCHEDULER
// =====================================

const startCommissionScheduler = () => {
    if (schedulerStarted) {
        console.log("Commission scheduler is already running.");
        return;
    }

    // Every Monday at 12:10 AM Sri Lanka time
    cron.schedule(
        "10 0 * * 1",
        async () => {
            await runWeeklyInvoiceGeneration();
        },
        {
            timezone: "Asia/Colombo"
        }
    );

    // Every day at 12:30 AM Sri Lanka time
    cron.schedule(
        "30 0 * * *",
        async () => {
            await runOverdueCommissionCheck();
        },
        {
            timezone: "Asia/Colombo"
        }
    );

    schedulerStarted = true;

    console.log(
        "Commission scheduler started successfully."
    );

    console.log(
        "Weekly invoices: Monday 12:10 AM (Asia/Colombo)."
    );

    console.log(
        "Overdue checks: Daily 12:30 AM (Asia/Colombo)."
    );

    // Check overdue invoices after server restart
    runOverdueCommissionCheck();
};

module.exports = {
    startCommissionScheduler
};
