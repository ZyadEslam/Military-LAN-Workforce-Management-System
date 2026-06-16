const jsonStorage = require('../utils/jsonStorage');
const validators = require('../utils/validators');
const dateUtils = require('../utils/dateUtils');
const { emitToAdmins, emitToSoldier, emitDashboardRefresh } = require('../socket');

function withSoldierName(requests, soldiers) {
  const soldierMap = new Map(soldiers.map((soldier) => [soldier.id, soldier]));
  return requests.map((request) => ({
    ...request,
    soldierName: (soldierMap.get(request.soldierId)?.name) || 'محذوف'
  }));
}

async function getAll(req, res, next) {
  try {
    const data = await jsonStorage.readData();
    const { status, month, soldierId } = req.query;
    const requestedSoldierId = req.user.role === 'soldier' ? req.user.id : soldierId;

    let requests = [...data.leaveRequests];

    if (status) {
      requests = requests.filter((request) => request.status === status);
    }

    if (requestedSoldierId) {
      requests = requests.filter((request) => request.soldierId === requestedSoldierId);
    }

    if (month) {
      const [year, parsedMonth] = month.split('-').map(Number);
      requests = requests.filter((request) => dateUtils.isSameMonth(request.createdAt, year, parsedMonth));
    }

    res.json({ success: true, data: withSoldierName(requests, data.soldiers) });
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const data = await jsonStorage.readData();
    const request = data.leaveRequests.find((item) => item.id === req.params.id);

    if (!request) {
      return res.status(404).json({ success: false, message: 'طلب الإجازة غير موجود' });
    }

    if (req.user.role === 'soldier' && request.soldierId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'غير مسموح بعرض هذا الطلب' });
    }

    const soldier = data.soldiers.find((item) => item.id === request.soldierId);
    res.json({
      success: true,
      data: {
        ...request,
        soldierName: (soldier && soldier.name) || 'محذوف'
      }
    });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const raw = req.body || {};
    const soldierId = req.user.role === 'soldier' ? req.user.id : raw.soldierId;

    const request = {
      id: jsonStorage.generateId(),
      soldierId,
      from: raw.from || '',
      to: raw.to || '',
      type: validators.sanitize(raw.type || 'اعتيادية'),
      status: 'pending',
      createdAt: dateUtils.getNowIsoString(),
      rejectReason: null
    };

    const { valid, errors } = validators.validateLeaveRequest(request);
    if (!valid) {
      return res.status(400).json({ success: false, message: errors.join(', ') });
    }

    const createdRequest = await jsonStorage.updateData((data) => {
      const soldier = data.soldiers.find((item) => item.id === soldierId);
      if (!soldier) {
        const error = new Error('المجند غير موجود');
        error.status = 400;
        throw error;
      }

      const overlappingPendingRequests = data.leaveRequests.filter((existingRequest) =>
        existingRequest.soldierId === soldierId &&
        existingRequest.status === 'pending' &&
        validators.datesOverlap(existingRequest.from, existingRequest.to, request.from, request.to)
      );

      if (overlappingPendingRequests.length > 0) {
        const error = new Error('يوجد طلب إجازة متداخل قيد الانتظار');
        error.status = 400;
        throw error;
      }

      const overlappingApprovedLeaves = data.leaves.filter((leave) =>
        leave.soldierId === soldierId &&
        validators.datesOverlap(leave.from, leave.to, request.from, request.to)
      );

      if (overlappingApprovedLeaves.length > 0) {
        const error = new Error('توجد إجازة معتمدة متداخلة');
        error.status = 400;
        throw error;
      }

      data.leaveRequests.push(request);
      return { response: { request, soldierName: soldier.name } };
    });

    await jsonStorage.logActivity('LEAVE_REQUEST', `${createdRequest.soldierName} - ${request.from}`);

    emitToAdmins('leaveRequest:new', createdRequest);

    res.status(201).json({ success: true, data: createdRequest.request });
  } catch (err) {
    next(err);
  }
}

async function approve(req, res, next) {
  try {
    const result = await jsonStorage.updateData((data) => {
      const index = data.leaveRequests.findIndex((item) => item.id === req.params.id);
      if (index === -1) {
        const error = new Error('طلب الإجازة غير موجود');
        error.status = 404;
        throw error;
      }

      const request = data.leaveRequests[index];
      if (request.status !== 'pending') {
        const error = new Error('تمت معالجة هذا الطلب مسبقاً');
        error.status = 400;
        throw error;
      }

      const overlappingApprovedLeaves = data.leaves.filter((leave) =>
        leave.soldierId === request.soldierId &&
        validators.datesOverlap(leave.from, leave.to, request.from, request.to)
      );

      if (overlappingApprovedLeaves.length > 0) {
        const error = new Error('توجد إجازة معتمدة متداخلة مع هذا الطلب');
        error.status = 400;
        throw error;
      }

      request.status = 'approved';
      request.processedAt = dateUtils.getNowIsoString();

      const leave = {
        id: jsonStorage.generateId(),
        soldierId: request.soldierId,
        from: request.from,
        to: request.to,
        type: request.type,
        status: 'approved',
        requestId: request.id,
        createdAt: request.createdAt
      };

      data.leaves.push(leave);
      data.leaveRequests[index] = request;

      return { response: { request: { ...request }, leave: { ...leave } } };
    });

    await jsonStorage.logActivity('LEAVE_APPROVED', result.request.id);

    emitToAdmins('leaveRequest:approved', result);
    emitToSoldier(result.soldierId, 'leaveRequest:approved', result);
    emitDashboardRefresh();

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function reject(req, res, next) {
  try {
    const result = await jsonStorage.updateData((data) => {
      const index = data.leaveRequests.findIndex((item) => item.id === req.params.id);
      if (index === -1) {
        const error = new Error('طلب الإجازة غير موجود');
        error.status = 404;
        throw error;
      }

      const request = data.leaveRequests[index];
      if (request.status !== 'pending') {
        const error = new Error('تمت معالجة هذا الطلب مسبقاً');
        error.status = 400;
        throw error;
      }

      request.status = 'rejected';
      request.rejectReason = validators.sanitize(req.body?.reason || '');
      request.processedAt = dateUtils.getNowIsoString();
      data.leaveRequests[index] = request;

      const soldier = data.soldiers.find((item) => item.id === request.soldierId);
      return {
        response: {
          request: { ...request },
          soldierName: soldier ? soldier.name : ''
        }
      };
    });

    await jsonStorage.logActivity('LEAVE_REJECTED', `${result.request.id} - ${result.request.rejectReason || ''}`);

    emitToAdmins('leaveRequest:rejected', result);
    emitToSoldier(result.soldierId, 'leaveRequest:rejected', result);
    emitDashboardRefresh();

    res.json({ success: true, data: result.request });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAll, getById, create, approve, reject };
