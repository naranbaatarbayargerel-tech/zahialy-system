const { test } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');

process.env.JWT_SECRET = 'test-only-secret';

test('owner login verifies stored password and never restores seed credentials', async () => {
  const repositoryPath = require.resolve('../services/auth-service/src/repositories/auth.repository');
  const servicePath = require.resolve('../services/auth-service/src/modules/auth/auth.service');
  const previousRepository = require.cache[repositoryPath];
  const previousService = require.cache[servicePath];
  const currentPassword = 'CurrentOwner42!';
  const storedPassword = await bcrypt.hash(currentPassword, 4);
  const mutations = [];
  require.cache[repositoryPath] = { id: repositoryPath, filename: repositoryPath, loaded: true, exports: {
    findManagerByEmail: async email => email === 'skylinelounge@gmail.com' ? {
      id: 1, organizationId: 1, name: 'Skyline Lounge', email,
      role: 'manager', password: storedPassword, organization: { id: 1 },
    } : null,
    updateStaffById: async () => { mutations.push('update'); throw new Error('Login must not change credentials'); },
    createManagerStaff: async () => { mutations.push('create'); throw new Error('Login must not create owners'); },
  } };
  delete require.cache[servicePath];
  try {
    const { ownerLogin } = require(servicePath);
    const result = await ownerLogin({ email: ' SkylineLounge@gmail.com ', password: currentPassword });
    assert.equal(result.owner.email, 'skylinelounge@gmail.com');
    assert.equal(typeof result.token, 'string');
    await assert.rejects(ownerLogin({ email: 'skylinelounge@gmail.com', password: 'Password123!' }), { statusCode: 401 });
    await assert.rejects(ownerLogin({ email: 'owner1@gmail.com', password: 'Password123!' }), { statusCode: 401 });
    assert.deepEqual(mutations, []);
  } finally {
    if (previousRepository) require.cache[repositoryPath] = previousRepository;
    else delete require.cache[repositoryPath];
    if (previousService) require.cache[servicePath] = previousService;
    else delete require.cache[servicePath];
  }
});
