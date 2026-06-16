const { verifyToken } = require('./middleware/auth');
const jsonStorage = require('./utils/jsonStorage');

let io = null;

function initSocket(server) {
  const socketIO = require('socket.io')(server, {
    cors: { origin: false }
  });

  socketIO.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = verifyToken(token);
      const account = await jsonStorage.findAccountForAuth(decoded);
      if (!account) {
        return next(new Error('Invalid token'));
      }

      socket.user = account;
      return next();
    } catch {
      return next(new Error('Invalid token'));
    }
  });

  socketIO.on('connection', (socket) => {
    if (socket.user.role === 'admin') {
      socket.join('admins');
    } else if (socket.user.role === 'soldier') {
      socket.join(`soldier:${socket.user.id}`);
    }

    socket.on('disconnect', () => {});
  });

  io = socketIO;
  return socketIO;
}

function getIO() {
  return io;
}

function emitToAdmins(event, payload) {
  if (io) io.to('admins').emit(event, payload);
}

function emitToSoldier(soldierId, event, payload) {
  if (io) io.to(`soldier:${soldierId}`).emit(event, payload);
}

function emitDashboardRefresh() {
  if (io) io.emit('dashboard:refresh');
}

module.exports = {
  initSocket,
  getIO,
  emitToAdmins,
  emitToSoldier,
  emitDashboardRefresh
};
