let socket = null;

function initSocket() {
  if (typeof io === 'undefined') return;

  const token = localStorage.getItem('token');
  if (!token) return;

  socket = io(window.location.origin, {
    auth: { token }
  });

  socket.on('connect_error', () => {});

  socket.on('leaveRequest:new', (data) => {
    if (currentUser?.role === 'admin') {
      showToast(`طلب إجازة جديد من ${data.soldierName || 'مجند'}`, 'success');
      fetchAndUpdateLeaveRequestsBadge();

      if (window.location.hash === '#leave-requests') {
        refreshCurrentPage();
      }
    }
  });

  socket.on('leaveRequest:approved', () => {
    showToast('تمت الموافقة على طلب الإجازة', 'success');

    if (currentUser?.role === 'admin') {
      fetchAndUpdateLeaveRequestsBadge();
    }

    if (window.location.hash === '#leave-requests' || window.location.hash === '#dashboard' || window.location.hash === '#leaves') {
      refreshCurrentPage();
    }
  });

  socket.on('leaveRequest:rejected', () => {
    showToast('تم رفض طلب الإجازة', 'warning');

    if (currentUser?.role === 'admin') {
      fetchAndUpdateLeaveRequestsBadge();
    }

    if (window.location.hash === '#leave-requests') {
      refreshCurrentPage();
    }
  });

  socket.on('dashboard:refresh', () => {
    if (['#dashboard', '#leaves', '#soldiers', '#assistants'].includes(window.location.hash) || !window.location.hash) {
      refreshCurrentPage();
    }
  });
}
