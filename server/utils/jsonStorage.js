const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { getNowIsoString } = require('./dateUtils');

const defaultDataDir = path.join(__dirname, '..', 'data');
const DATA_DIR = process.env.MILITARY_APP_DATA_DIR || defaultDataDir;
const DATA_FILE = path.join(DATA_DIR, 'data.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const ACTIVITY_LOG = path.join(DATA_DIR, 'activity.log');
const MAX_BACKUPS = Math.max(5, Number(process.env.MILITARY_APP_MAX_BACKUPS || 25));

const DEFAULT_DATA = {
  users: [],
  soldiers: [],
  assistants: [],
  leaveRequests: [],
  leaves: []
};

let cachedData = null;
let operationChain = Promise.resolve();

function cloneData(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeData(data = {}) {
  return {
    users: Array.isArray(data.users) ? data.users : [],
    soldiers: Array.isArray(data.soldiers) ? data.soldiers : [],
    assistants: Array.isArray(data.assistants) ? data.assistants : [],
    leaveRequests: Array.isArray(data.leaveRequests) ? data.leaveRequests : [],
    leaves: Array.isArray(data.leaves) ? data.leaves : []
  };
}

async function ensureDirectories() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(BACKUP_DIR, { recursive: true });
}

async function readJsonFile(filePath) {
  const content = await fs.readFile(filePath, 'utf8');
  return JSON.parse(content);
}

async function loadDataFromDisk(force = false) {
  await ensureDirectories();

  if (!force && cachedData) {
    return cloneData(cachedData);
  }

  try {
    const parsed = normalizeData(await readJsonFile(DATA_FILE));
    cachedData = parsed;
    return cloneData(parsed);
  } catch (err) {
    if (err.code === 'ENOENT') {
      cachedData = normalizeData(DEFAULT_DATA);
      await persistData(cachedData, { createBackup: false });
      return cloneData(cachedData);
    }

    if (err instanceof SyntaxError) {
      const restored = await recoverFromLatestBackup();
      if (restored) {
        cachedData = restored;
        return cloneData(restored);
      }
    }

    throw new Error(`Failed to read data: ${err.message}`);
  }
}

async function recoverFromLatestBackup() {
  const backups = await getBackups();
  if (!backups.length) return null;

  const latestBackupPath = path.join(BACKUP_DIR, backups[0]);
  const restored = normalizeData(await readJsonFile(latestBackupPath));
  await persistData(restored, { createBackup: false });
  return restored;
}

async function createBackup() {
  try {
    const content = await fs.readFile(DATA_FILE, 'utf8');
    const backupName = `backup_${Date.now()}.json`;
    const backupPath = path.join(BACKUP_DIR, backupName);
    await fs.writeFile(backupPath, content, 'utf8');
    await trimBackups();
    return backupPath;
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error('Backup failed:', err.message);
    }
    return null;
  }
}

async function trimBackups() {
  const backups = await getBackups();
  const staleBackups = backups.slice(MAX_BACKUPS);

  await Promise.all(
    staleBackups.map((fileName) => fs.unlink(path.join(BACKUP_DIR, fileName)).catch(() => {}))
  );
}

async function persistData(data, options = {}) {
  const { createBackup: shouldCreateBackup = true } = options;
  const normalized = normalizeData(data);

  await ensureDirectories();

  if (shouldCreateBackup) {
    await createBackup();
  }

  const tempFile = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
  const json = JSON.stringify(normalized, null, 2);

  await fs.writeFile(tempFile, json, 'utf8');
  try {
    await fs.rename(tempFile, DATA_FILE);
  } catch (err) {
    if (err.code === 'EEXIST' || err.code === 'EPERM') {
      await fs.rm(DATA_FILE, { force: true });
      await fs.rename(tempFile, DATA_FILE);
    } else {
      await fs.rm(tempFile, { force: true }).catch(() => {});
      throw err;
    }
  }

  cachedData = normalized;
  return cloneData(normalized);
}

function enqueue(task) {
  const run = operationChain.then(task, task);
  operationChain = run.catch(() => {});
  return run;
}

async function readData() {
  return loadDataFromDisk();
}

async function ensureCacheLoaded() {
  if (!cachedData) {
    await loadDataFromDisk(true);
  }
}

async function findAccountForAuth(decoded) {
  await ensureCacheLoaded();

  if (decoded.role === 'admin') {
    const user = cachedData.users.find((item) => item.id === decoded.id);
    if (!user) return null;

    const tokenVersion = user.tokenVersion || 0;
    if ((decoded.tokenVersion || 0) !== tokenVersion) {
      return null;
    }

    return { id: user.id, username: user.username, role: 'admin' };
  }

  if (decoded.role === 'soldier') {
    const soldier = cachedData.soldiers.find((item) => item.id === decoded.id);
    if (!soldier) return null;

    const tokenVersion = soldier.tokenVersion || 0;
    if ((decoded.tokenVersion || 0) !== tokenVersion) {
      return null;
    }

    return {
      id: soldier.id,
      username: soldier.username,
      role: 'soldier',
      name: soldier.name
    };
  }

  return null;
}

async function writeData(data) {
  return enqueue(() => persistData(data));
}

async function updateData(mutator) {
  return enqueue(async () => {
    const current = await loadDataFromDisk();
    const workingCopy = cloneData(current);
    const mutationResult = await mutator(workingCopy);

    let nextData = workingCopy;
    let response;

    if (mutationResult && typeof mutationResult === 'object') {
      if (Object.prototype.hasOwnProperty.call(mutationResult, 'data')) {
        nextData = mutationResult.data;
      }
      if (Object.prototype.hasOwnProperty.call(mutationResult, 'response')) {
        response = mutationResult.response;
      }
    } else if (mutationResult !== undefined) {
      response = mutationResult;
    }

    const persisted = await persistData(nextData);
    return response === undefined ? persisted : response;
  });
}

async function logActivity(action, details = '') {
  try {
    await ensureDirectories();
    const timestamp = getNowIsoString();
    const logEntry = `[${timestamp}] ${action} ${details}\n`;
    await fs.appendFile(ACTIVITY_LOG, logEntry, 'utf8');
  } catch (err) {
    console.error('Log failed:', err.message);
  }
}

function generateId() {
  return uuidv4();
}

async function getBackups() {
  await ensureDirectories();

  try {
    const files = await fs.readdir(BACKUP_DIR);
    return files
      .filter((file) => file.endsWith('.json'))
      .sort((left, right) => {
        const leftTime = parseInt(left.replace('backup_', '').replace('.json', ''), 10) || 0;
        const rightTime = parseInt(right.replace('backup_', '').replace('.json', ''), 10) || 0;
        return rightTime - leftTime;
      });
  } catch {
    return [];
  }
}

async function restoreBackup(backupFilename) {
  const backupPath = path.join(BACKUP_DIR, backupFilename);
  const content = normalizeData(await readJsonFile(backupPath));
  return writeData(content);
}

module.exports = {
  readData,
  writeData,
  updateData,
  findAccountForAuth,
  generateId,
  logActivity,
  createBackup,
  getBackups,
  restoreBackup,
  DEFAULT_DATA,
  DATA_FILE,
  BACKUP_DIR
};
