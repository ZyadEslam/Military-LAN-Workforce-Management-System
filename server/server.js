const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const { initSocket } = require('./socket');
const { errorHandler } = require('./utils/errorHandler');
const { createRateLimiter } = require('./utils/rateLimit');

const authRoutes = require('./routes/auth');
const soldiersRoutes = require('./routes/soldiers');
const leaveRequestsRoutes = require('./routes/leaveRequests');
const leavesRoutes = require('./routes/leaves');
const assistantsRoutes = require('./routes/assistants');
const dashboardRoutes = require('./routes/dashboard');
const printRoutes = require('./routes/print');

const app = express();
const server = http.createServer(app);
const loginRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxAttempts: 10 });

initSocket(server);

app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '300kb' }));
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString()
    }
  });
});

app.use('/api/auth/login', loginRateLimit);
app.use('/api/auth', authRoutes);
app.use('/api/soldiers', soldiersRoutes);
app.use('/api/leave-requests', leaveRequestsRoutes);
app.use('/api/leaves', leavesRoutes);
app.use('/api/assistants', assistantsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/print', printRoutes);

app.use(express.static(path.join(__dirname, '..', 'public'), {
  maxAge: process.env.NODE_ENV === 'production' ? '1d' : 0
}));

app.get('/', (req, res) => {
  res.redirect('/login.html');
});

app.use(errorHandler);

const PORT = process.env.PORT || 8000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n========================================`);
  console.log(`  Military Soldiers Management System`);
  console.log(`========================================`);
  console.log(`  Server running at:`);
  console.log(`  - http://localhost:${PORT}`);
  console.log(`  LAN: http://<SERVER_IP>:${PORT}`);
  console.log(`========================================\n`);
});
