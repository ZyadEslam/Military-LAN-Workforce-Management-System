const bcrypt = require('bcryptjs');
const jsonStorage = require('../utils/jsonStorage');
const validators = require('../utils/validators');
const { generateToken } = require('../middleware/auth');

async function login(req, res, next) {
  try {
    const { username, password } = req.body || {};

    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'اسم المستخدم وكلمة المرور مطلوبان' });
    }

    const data = await jsonStorage.readData();

    const admin = data.users.find((user) => user.username === username);
    if (admin) {
      const passwordMatches = await bcrypt.compare(password, admin.passwordHash);
      if (!passwordMatches) {
        return res.status(401).json({ success: false, message: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
      }

      const token = generateToken({
        id: admin.id,
        role: 'admin',
        tokenVersion: admin.tokenVersion || 0
      });
      return res.json({
        success: true,
        data: {
          token,
          user: { id: admin.id, username: admin.username, role: 'admin' }
        }
      });
    }

    const soldier = data.soldiers.find((item) => item.username === username);
    if (soldier) {
      const passwordMatches = await bcrypt.compare(password, soldier.passwordHash);
      if (!passwordMatches) {
        return res.status(401).json({ success: false, message: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
      }

      const token = generateToken({
        id: soldier.id,
        role: 'soldier',
        tokenVersion: soldier.tokenVersion || 0
      });
      return res.json({
        success: true,
        data: {
          token,
          user: {
            id: soldier.id,
            username: soldier.username,
            role: 'soldier',
            name: soldier.name
          }
        }
      });
    }

    return res.status(401).json({ success: false, message: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    res.json({ success: true, data: { user: req.user } });
  } catch (err) {
    next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'غير مسموح' });
    }

    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'كلمة المرور الحالية والجديدة مطلوبتان' });
    }

    const passwordCheck = validators.validatePassword(newPassword);
    if (!passwordCheck.valid) {
      return res.status(400).json({ success: false, message: passwordCheck.errors.join(', ') });
    }

    await jsonStorage.updateData(async (data) => {
      const user = data.users.find((item) => item.id === req.user.id);
      if (!user) {
        const error = new Error('المستخدم غير موجود');
        error.status = 404;
        throw error;
      }

      const passwordMatches = await bcrypt.compare(String(currentPassword), user.passwordHash);
      if (!passwordMatches) {
        const error = new Error('كلمة المرور الحالية غير صحيحة');
        error.status = 400;
        throw error;
      }

      user.passwordHash = await bcrypt.hash(String(newPassword), 10);
      user.tokenVersion = (user.tokenVersion || 0) + 1;
    });

    await jsonStorage.logActivity('CHANGE_PASSWORD', `Admin ${req.user.username}`);
    res.json({ success: true, message: 'تم تغيير كلمة المرور بنجاح. يرجى تسجيل الدخول مرة أخرى.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { login, me, changePassword };
