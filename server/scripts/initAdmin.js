const bcrypt = require('bcryptjs');
const jsonStorage = require('../utils/jsonStorage');

async function init() {
  const data = await jsonStorage.readData();
  const existing = (data.users || []).find((user) => user.username === 'admin');

  if (existing) {
    console.log('Admin account already exists — password was NOT reset.');
    console.log('To create a new admin, delete the admin user from data.json and run setup again.');
    return;
  }

  const defaultPassword = process.env.ADMIN_DEFAULT_PASSWORD || 'admin123';
  const passwordHash = await bcrypt.hash(defaultPassword, 10);

  const admin = {
    id: require('uuid').v4(),
    username: 'admin',
    passwordHash,
    role: 'admin',
    tokenVersion: 0
  };

  await jsonStorage.updateData((store) => {
    if (!store.users) store.users = [];
    store.users.push(admin);
  });

  console.log('Admin initialized.');
  console.log(`Username: admin`);
  console.log(`Password: ${defaultPassword}`);
  console.log('Change this password immediately after first login.');
}

init().catch(console.error);
