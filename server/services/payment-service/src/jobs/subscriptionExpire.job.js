const cron = require("node-cron");
require("../utils/loadEnv");
const prisma = require("../utils/prisma");

// Request-time guards enforce the deadline even while this service sleeps.
// The job also persists the expired status for reports and admin screens.
async function expireSubscriptions() {
  const now = new Date();

  const result = await prisma.organization.updateMany({
    where: {
      subscriptionStatus: "active",
      OR: [{ subscriptionExpiry: { lte: now } }, { subscriptionExpiry: null }],
    },
    data: {
      subscriptionStatus: "expired",
      isApproved: false,
    },
  });

  return result;
}

function startSubscriptionExpireJob() {
  const expireTask = cron.schedule("*/30 * * * *", async () => {
    try {
      await expireSubscriptions();
    } catch (error) {
      console.error("[subscription-expire-job]", error);
    }
  });

  return { expireTask };
}

module.exports = {
  expireSubscriptions,
  startSubscriptionExpireJob,
};
