function sanitizeSoldierResponse(soldier) {
  if (!soldier) return soldier;
  const { passwordHash, ...rest } = soldier;
  return rest;
}

module.exports = { sanitizeSoldierResponse };
