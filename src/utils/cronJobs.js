const cron = require("node-cron");
const appointment = require("../models/patient/appointment");
const { status } = require("./enums");

// Cron jobs to auto-expire pending appointments.
cron.schedule("0 0 * * *", async () => {
    try {
        const now = new Date();
        const gracePeriod = 30 * 60 * 1000; // 30 minutes
        const cutoffTime = new Date(now.getTime() - gracePeriod);
    
        await appointment.deleteMany({
          status: status[0],
          createdAt: { $lt: cutoffTime },
        });
    
        console.log('✅ Expired pending appointments deleted (with grace period).');
      } catch (error) {
        console.error('❌ Cron Job Error:', error);
      }
});
