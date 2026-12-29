require('dotenv/config');
const fs = require('node:fs');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const { createPrismaPgAdapter } = require('./prismaAdapter');

function ownerEmail(name) {
  const slug = String(name).normalize('NFKD').toLowerCase()
    .replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
  if (!slug) throw new Error('Organization name needs an explicit Latin email mapping.');
  return `${slug}@gmail.com`;
}

async function importOrganizations(prisma, catalog, password, accountsOnly = false) {
  if (!password || password.length < 8) throw new Error('OWNER_IMPORT_PASSWORD must contain at least 8 characters.');
  if (!Array.isArray(catalog.organizations) || !catalog.organizations.length) throw new Error('Empty organization catalog.');
  const emails = catalog.organizations.map(org => ownerEmail(org.name));
  if (new Set(emails).size !== emails.length) throw new Error('Organization names produce duplicate owner emails.');

  return prisma.$transaction(async tx => {
    const results = [];
    for (const source of catalog.organizations) {
      const email = ownerEmail(source.name);
      const matches = await tx.organization.findMany({ where: { name: { equals: source.name, mode: 'insensitive' } } });
      if (matches.length > 1) throw new Error(`Ambiguous organization: ${source.name}`);
      let organization = matches[0];
      if (!organization && accountsOnly) throw new Error(`Missing organization: ${source.name}`);
      if (!organization) {
        const { tables, menuItems, ...data } = source;
        if (data.subscriptionExpiry) data.subscriptionExpiry = new Date(data.subscriptionExpiry);
        for (const key of ['exteriorImages', 'interiorImages']) if (data[key] === null) delete data[key];
        organization = await tx.organization.create({ data: {
          ...data,
          tables: { create: tables.map(table => ({ ...table,
            // Reservations are not part of the catalog import.
            status: ['reserved', 'occupied'].includes(table.status) ? 'available' : table.status,
          })) },
          menuItems: { create: menuItems },
        } });
      }
      const collision = await tx.staff.findFirst({ where: {
        email: { equals: email, mode: 'insensitive' }, organizationId: { not: organization.id },
      } });
      if (collision) throw new Error(`Owner email already belongs to another organization: ${email}`);
      const managers = await tx.staff.findMany({ where: { organizationId: organization.id, role: 'manager' }, orderBy: { id: 'asc' } });
      const primary = managers.find(manager => manager.email.toLowerCase() === email) || managers[0];
      const passwordHash = await bcrypt.hash(password, 12);
      if (primary) {
        await tx.staff.update({ where: { id: primary.id }, data: { email, name: organization.name, password: passwordHash } });
        await tx.staff.updateMany({ where: { organizationId: organization.id, role: 'manager', id: { not: primary.id } }, data: { password: passwordHash } });
      } else {
        await tx.staff.create({ data: { organizationId: organization.id, email, name: organization.name,
          phone: organization.phone, role: 'manager', password: passwordHash } });
      }
      results.push({ name: organization.name, email });
    }
    return results;
  }, { timeout: 180000, maxWait: 10000 });
}

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error('Usage: node scripts/import-organizations.js CATALOG.json [--accounts-only]');
  const prisma = new PrismaClient({ adapter: createPrismaPgAdapter(process.env.DATABASE_URL) });
  try {
    const accounts = await importOrganizations(prisma, JSON.parse(fs.readFileSync(file, 'utf8')),
      process.env.OWNER_IMPORT_PASSWORD, process.argv.includes('--accounts-only'));
    console.log(`Imported/configured ${accounts.length} organization owner accounts. Passwords were hashed and are not printed.`);
  } finally { await prisma.$disconnect(); }
}

if (require.main === module) main().catch(error => {
  console.error('Organization import failed:', error.code || error.name);
  process.exitCode = 1;
});
module.exports = { ownerEmail, importOrganizations };
