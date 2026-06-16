function errorHandler(err, req, res, next) {
  console.error('Error:', err.message);
  const status = err.status || 500;
  const isProduction = process.env.NODE_ENV === 'production';

  res.status(status).json({
    success: false,
    message: status >= 500 && isProduction
      ? 'حدث خطأ في الخادم'
      : (err.message || 'حدث خطأ في الخادم')
  });
}

module.exports = { errorHandler };
