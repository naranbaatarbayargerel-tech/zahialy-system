const prisma = require("../utils/prisma");

async function findOwnerSubscription(organizationId) {
  const [organization, payments] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        subscriptionStatus: true,
        subscriptionExpiry: true,
        isApproved: true,
        name: true,
      },
    }),
    prisma.payment.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const isActive = Boolean(organization?.isApproved && organization.subscriptionStatus === 'active' &&
    organization.subscriptionExpiry && new Date(organization.subscriptionExpiry).getTime() > Date.now());
  return { organization, payments, isActive, plan: { name: 'monthly', amount: 50000, currency: 'MNT', months: 1 } };
}

module.exports = {
  findOwnerSubscription,
};
