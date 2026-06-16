const bcrypt = require('bcryptjs');
const jsonStorage = require('../utils/jsonStorage');
const validators = require('../utils/validators');
const dateUtils = require('../utils/dateUtils');
const { sanitizeSoldierResponse } = require('../utils/sanitize');
const { emitDashboardRefresh } = require('../socket');

function sortByConscription(left, right) {
  return dateUtils.getDateTimestamp(left.conscriptionDate) - dateUtils.getDateTimestamp(right.conscriptionDate);
}

async function getAll(req, res, next) {
  try {
    const data = await jsonStorage.readData();
    const soldiers = data.soldiers
      .map(sanitizeSoldierResponse)
      .sort(sortByConscription);

    res.json({ success: true, data: soldiers });
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const data = await jsonStorage.readData();
    const soldier = data.soldiers.find((item) => item.id === req.params.id);

    if (!soldier) {
      return res.status(404).json({ success: false, message: 'المجند غير موجود' });
    }

    res.json({ success: true, data: sanitizeSoldierResponse(soldier) });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const raw = req.body || {};
    const password = raw.password;

    if (!password || typeof password !== 'string') {
      return res.status(400).json({ success: false, message: 'كلمة المرور مطلوبة عند إنشاء حساب مجند' });
    }

    const passwordCheck = validators.validatePassword(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({ success: false, message: passwordCheck.errors.join(', ') });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const soldier = {
      id: jsonStorage.generateId(),
      name: validators.sanitize(raw.name || ''),
      username: validators.sanitize(raw.username || ''),
      passwordHash,
      role: 'soldier',
      position: validators.sanitize(raw.position || ''),
      conscriptionDate: raw.conscriptionDate || '',
      phone: validators.sanitize(raw.phone || ''),
      education: validators.sanitize(raw.education || ''),
      workType: raw.workType || 'daily'
    };

    const { valid, errors } = validators.validateSoldier(soldier);
    if (!valid) {
      return res.status(400).json({ success: false, message: errors.join(', ') });
    }

    await jsonStorage.updateData((data) => {
      if (data.soldiers.some((item) => item.username === soldier.username)) {
        const error = new Error('اسم المستخدم مستخدم بالفعل');
        error.status = 400;
        throw error;
      }

      data.soldiers.push(soldier);
    });

    await jsonStorage.logActivity('ADD_SOLDIER', soldier.name);
    res.status(201).json({ success: true, data: sanitizeSoldierResponse(soldier) });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const raw = req.body || {};

    const updatedSoldier = await jsonStorage.updateData(async (data) => {
      const index = data.soldiers.findIndex((item) => item.id === req.params.id);
      if (index === -1) {
        const error = new Error('المجند غير موجود');
        error.status = 404;
        throw error;
      }

      const soldier = {
        ...data.soldiers[index],
        name: validators.sanitize(raw.name ?? data.soldiers[index].name),
        username: validators.sanitize(raw.username ?? data.soldiers[index].username),
        position: validators.sanitize(raw.position ?? data.soldiers[index].position),
        conscriptionDate: raw.conscriptionDate ?? data.soldiers[index].conscriptionDate,
        phone: validators.sanitize(raw.phone ?? data.soldiers[index].phone),
        education: validators.sanitize(raw.education ?? data.soldiers[index].education),
        workType: raw.workType ?? data.soldiers[index].workType
      };

      if (raw.password) {
        const passwordCheck = validators.validatePassword(raw.password);
        if (!passwordCheck.valid) {
          const error = new Error(passwordCheck.errors.join(', '));
          error.status = 400;
          throw error;
        }

        soldier.passwordHash = await bcrypt.hash(raw.password, 10);
        soldier.tokenVersion = (soldier.tokenVersion || 0) + 1;
      }

      const { valid, errors } = validators.validateSoldier(soldier);
      if (!valid) {
        const error = new Error(errors.join(', '));
        error.status = 400;
        throw error;
      }

      const duplicateUsername = data.soldiers.some((item) => item.id !== soldier.id && item.username === soldier.username);
      if (duplicateUsername) {
        const error = new Error('اسم المستخدم مستخدم بالفعل');
        error.status = 400;
        throw error;
      }

      data.soldiers[index] = soldier;
      return { response: sanitizeSoldierResponse(soldier) };
    });

    await jsonStorage.logActivity('UPDATE_SOLDIER', updatedSoldier.name);
    res.json({ success: true, data: updatedSoldier });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const removedSoldier = await jsonStorage.updateData((data) => {
      const index = data.soldiers.findIndex((item) => item.id === req.params.id);
      if (index === -1) {
        const error = new Error('المجند غير موجود');
        error.status = 404;
        throw error;
      }

      const soldier = data.soldiers[index];
      data.soldiers.splice(index, 1);
      data.leaves = data.leaves.filter((leave) => leave.soldierId !== soldier.id);
      data.leaveRequests = data.leaveRequests.filter((request) => request.soldierId !== soldier.id);

      return { response: sanitizeSoldierResponse(soldier) };
    });

    await jsonStorage.logActivity('DELETE_SOLDIER', removedSoldier.name);

    emitDashboardRefresh();

    res.json({ success: true, message: 'تم حذف المجند وكل السجلات المرتبطة به بنجاح' });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAll, getById, create, update, remove };
