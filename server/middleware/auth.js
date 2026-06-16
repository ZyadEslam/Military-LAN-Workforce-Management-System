const jwt = require('jsonwebtoken');
const jsonStorage = require('../utils/jsonStorage');

const isProduction = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET || (isProduction ? null : 'military-lan-dev-secret');
const JWT_EXPIRY = '7d';

if (!JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is required in production.');
  process.exit(1);
}

if (isProduction && JWT_SECRET.length < 32) {
  console.error('FATAL: JWT_SECRET must be at least 32 characters in production.');
  process.exit(1);
}

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      return res.status(401).json({ success: false, message: 'يجب تسجيل الدخول' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const account = await jsonStorage.findAccountForAuth(decoded);

    if (!account) {
      return res.status(401).json({ success: false, message: 'المستخدم غير موجود أو انتهت صلاحية الجلسة' });
    }

    req.user = account;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'انتهت الجلسة، يرجى تسجيل الدخول مرة أخرى' });
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ success: false, message: 'رمز غير صالح' });
    }
    next(err);
  }
}

function requireAdmin(req, res, next) {
  if (req.user && req.user.role === 'admin') {
    return next();
  }
  return res.status(403).json({ success: false, message: 'الوصول مرفوض - صلاحيات الضابط مطلوبة' });
}

function requireSoldier(req, res, next) {
  if (req.user && req.user.role === 'soldier') {
    return next();
  }
  return res.status(403).json({ success: false, message: 'الوصول مرفوض' });
}

function generateToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRY });
}

function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

module.exports = {
  authenticate,
  requireAdmin,
  requireSoldier,
  generateToken,
  verifyToken,
  JWT_SECRET
};
