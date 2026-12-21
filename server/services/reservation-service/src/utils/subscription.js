const httpError = require('./httpError');

async function requireBookingAccess(tx, organizationId) {
  // Share locks allow bookings concurrently but serialize against expiry/renewal.
  await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${organizationId} FOR SHARE`;
  const organization = await tx.organization.findUnique({ where: { id: organizationId } });
  if (!organization) throw httpError(404, 'Organization not found.');
  if (!organization.isApproved || organization.subscriptionStatus !== 'active' ||
      !organization.subscriptionExpiry || new Date(organization.subscriptionExpiry).getTime() <= Date.now()) {
    throw httpError(402, 'Байгууллагын эрхийн хугацаа дууссан тул захиалга түр авахгүй байна.');
  }
  return organization;
}

module.exports = { requireBookingAccess };
