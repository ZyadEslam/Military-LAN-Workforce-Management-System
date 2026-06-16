async function loadLeaveRequests(container) {
  const isAdmin = currentUser.role === 'admin';
  const state = {
    month: getCurrentMonthValue(),
    status: 'all'
  };

  container.innerHTML = `
    ${renderPageIntro({
      kicker: 'طلبات الإجازة',
      title: isAdmin ? 'قائمة الاعتماد والمراجعة' : 'طلب إجازة ومتابعة الحالة',
      description: isAdmin
        ? 'مراجعة الطلبات المعلقة، متابعة القرارات السابقة، والحفاظ على انضباط دورة الاعتماد.'
        : 'تقديم طلب جديد ومتابعة جميع الطلبات السابقة من نفس الشاشة.',
      meta: [
        `شهر العرض: ${formatMonthLabel(state.month)}`,
        isAdmin ? 'صلاحية الاعتماد والرفض متاحة' : 'تستقبل القرارات مباشرة داخل حسابك'
      ]
    })}

    ${!isAdmin ? renderSoldierRequestForm() : ''}

    <div class="card">
      <div class="table-topbar">
        <div class="panel-title-group">
          <h2>فلاتر المتابعة</h2>
          <p>اختر الشهر المطلوب ثم صفِّ النتائج حسب الحالة.</p>
        </div>
      </div>
      <div class="control-grid">
        <div class="form-group">
          <label for="requestMonthFilter">الشهر</label>
          <input type="month" id="requestMonthFilter" value="${state.month}">
        </div>
        <div class="form-group">
          <label for="requestStatusFilter">الحالة</label>
          <select id="requestStatusFilter">
            <option value="all">كل الحالات</option>
            <option value="pending">قيد الانتظار</option>
            <option value="approved">معتمد</option>
            <option value="rejected">مرفوض</option>
          </select>
        </div>
      </div>
      <div class="form-actions">
        <button class="btn btn-primary" id="applyRequestFilters">تحديث القائمة</button>
      </div>
    </div>

    <div id="leaveRequestSummary"></div>

    <div class="card">
      <div class="table-topbar">
        <div class="panel-title-group">
          <h2>${isAdmin ? 'طلبات الإجازة' : 'طلباتي'}</h2>
          <p>${isAdmin ? 'اتخاذ القرار ومراجعة السجل الكامل لهذا الشهر.' : 'متابعة الطلبات المقدمة والقرارات الصادرة.'}</p>
        </div>
      </div>
      <div id="requestsList">${renderPageLoading('جارٍ تحميل الطلبات...')}</div>
    </div>
  `;

  if (!isAdmin) {
    bindLeaveRequestForm(container);
  }

  const fetchRequests = async () => {
    const listEl = document.getElementById('requestsList');
    const summaryEl = document.getElementById('leaveRequestSummary');

    listEl.innerHTML = renderPageLoading('جارٍ تحديث الطلبات...');

    const params = new URLSearchParams();
    params.set('month', state.month);

    if (!isAdmin) {
      params.set('soldierId', currentUser.id);
    }

    if (state.status !== 'all') {
      params.set('status', state.status);
    }

    try {
      const res = await api(`/api/leave-requests?${params.toString()}`);
      const requests = res.data || [];

      summaryEl.innerHTML = renderLeaveRequestsSummary(requests, isAdmin);
      listEl.innerHTML = renderRequestsTable(requests, isAdmin);

      if (isAdmin) {
        const pendingCount = requests.filter((request) => request.status === 'pending').length;
        fetchAndUpdateLeaveRequestsBadge(pendingCount);
      }

      bindRequestActions(container, fetchRequests);
    } catch (err) {
      summaryEl.innerHTML = '';
      listEl.innerHTML = renderEmptyState('تعذر تحميل الطلبات', err.message || 'حدث خطأ أثناء قراءة بيانات الطلبات.');
    }
  };

  document.getElementById('applyRequestFilters').addEventListener('click', () => {
    state.month = document.getElementById('requestMonthFilter').value;
    state.status = document.getElementById('requestStatusFilter').value;
    fetchRequests();
  });

  fetchRequests();
}

function renderSoldierRequestForm() {
  const today = getTodayISO();

  return `
    <div class="card">
      <div class="table-topbar">
        <div class="panel-title-group">
          <h2>تقديم طلب جديد</h2>
          <p>تأكد من صحة الفترة المطلوبة قبل الإرسال حتى لا يتعارض الطلب مع أي إجازة أخرى.</p>
        </div>
      </div>
      <form id="leaveRequestForm">
        <div class="control-grid">
          <div class="form-group">
            <label for="reqFrom">من</label>
            <input type="date" id="reqFrom" min="${today}" required>
          </div>
          <div class="form-group">
            <label for="reqTo">إلى</label>
            <input type="date" id="reqTo" min="${today}" required>
          </div>
          <div class="form-group">
            <label for="reqType">نوع الإجازة</label>
            <input type="text" id="reqType" value="اعتيادية" required>
          </div>
        </div>
        <p class="inline-note" style="margin-top: 12px;">إذا تم اعتماد الطلب فسيظهر تلقائياً ضمن سجل الإجازات المعتمدة.</p>
        <div class="form-actions" style="margin-top: 18px;">
          <button type="submit" class="btn btn-primary">إرسال الطلب</button>
        </div>
      </form>
    </div>
  `;
}

function bindLeaveRequestForm(container) {
  const form = document.getElementById('leaveRequestForm');
  const reqFrom = document.getElementById('reqFrom');
  const reqTo = document.getElementById('reqTo');

  reqFrom.addEventListener('change', () => {
    reqTo.min = reqFrom.value || getTodayISO();
    if (reqTo.value && reqTo.value < reqFrom.value) {
      reqTo.value = reqFrom.value;
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const from = reqFrom.value;
    const to = reqTo.value;

    if (from > to) {
      showToast('تاريخ البداية يجب أن يسبق أو يساوي تاريخ النهاية', 'error');
      return;
    }

    try {
      await api('/api/leave-requests', {
        method: 'POST',
        body: JSON.stringify({
          from,
          to,
          type: document.getElementById('reqType').value.trim() || 'اعتيادية',
          soldierId: currentUser.id
        })
      });

      showToast('تم إرسال الطلب بنجاح', 'success');
      form.reset();
      reqTo.min = getTodayISO();
      loadLeaveRequests(container);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function renderLeaveRequestsSummary(requests, isAdmin) {
  const summary = requests.reduce((acc, request) => {
    acc.total += 1;
    acc[request.status] += 1;
    return acc;
  }, {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0
  });

  return renderMetricGrid([
    {
      label: 'إجمالي الطلبات',
      value: String(summary.total),
      caption: isAdmin ? 'جميع الطلبات داخل شهر المتابعة' : 'طلباتك خلال شهر العرض',
      tone: 'neutral'
    },
    {
      label: 'قيد الانتظار',
      value: String(summary.pending),
      caption: isAdmin ? 'تتطلب قراراً من الإدارة' : 'بانتظار المراجعة',
      tone: summary.pending ? 'warning' : 'success'
    },
    {
      label: 'معتمدة',
      value: String(summary.approved),
      caption: 'تم تحويلها إلى سجل الإجازات المعتمد',
      tone: 'success'
    },
    {
      label: 'مرفوضة',
      value: String(summary.rejected),
      caption: 'تحقق من سبب الرفض إذا كان متاحاً',
      tone: summary.rejected ? 'danger' : 'neutral'
    }
  ]);
}

function renderRequestsTable(requests, isAdmin) {
  if (!requests.length) {
    return renderEmptyState('لا توجد طلبات', 'لا توجد طلبات مطابقة للفلاتر المحددة حالياً.');
  }

  return `
    <div class="table-wrapper">
      <table class="data-table">
        <thead>
          <tr>
            <th>${isAdmin ? 'المجند' : 'الفترة'}</th>
            ${isAdmin ? '<th>الفترة</th>' : ''}
            <th>النوع</th>
            <th>الحالة</th>
            <th>تاريخ التقديم</th>
            <th>ملاحظات</th>
            ${isAdmin ? '<th>إجراءات</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${requests.map((request) => {
            const status = getRequestStatusMeta(request.status);
            return `
              <tr>
                <td>
                  <div class="table-person">
                    <strong>${escapeHtml(isAdmin ? (request.soldierName || 'مجند محذوف') : `من ${formatDateShort(request.from)}`)}</strong>
                    <span class="table-subtle">${isAdmin ? 'صاحب الطلب' : `إلى ${formatDateShort(request.to)}`}</span>
                  </div>
                </td>
                ${isAdmin ? `
                  <td>
                    <div class="table-person">
                      <strong>${formatDateShort(request.from)}</strong>
                      <span class="table-subtle">حتى ${formatDateShort(request.to)}</span>
                    </div>
                  </td>
                ` : ''}
                <td>${renderStatusPill(request.type || 'اعتيادية', 'neutral')}</td>
                <td>${renderStatusPill(status.label, status.tone)}</td>
                <td>${escapeHtml(formatDateTimeArabic(request.createdAt))}</td>
                <td>
                  <div class="table-person">
                    <strong>${escapeHtml(request.rejectReason || (request.status === 'approved' ? 'تم الاعتماد بنجاح' : 'لا توجد ملاحظات مسجلة'))}</strong>
                    <span class="table-subtle">${request.processedAt ? `آخر معالجة: ${formatDateTimeArabic(request.processedAt)}` : 'لم تتم المعالجة بعد'}</span>
                  </div>
                </td>
                ${isAdmin ? `
                  <td>
                    ${request.status === 'pending' ? `
                      <div class="table-actions">
                        <button class="btn btn-success btn-sm" data-id="${request.id}" data-action="approve-request">اعتماد</button>
                        <button class="btn btn-danger btn-sm" data-id="${request.id}" data-action="reject-request">رفض</button>
                      </div>
                    ` : renderStatusPill('تمت المعالجة', 'neutral')}
                  </td>
                ` : ''}
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function getRequestStatusMeta(status) {
  if (status === 'approved') return { label: 'معتمد', tone: 'success' };
  if (status === 'rejected') return { label: 'مرفوض', tone: 'danger' };
  return { label: 'قيد الانتظار', tone: 'warning' };
}

function bindRequestActions(container, onRefresh) {
  container.querySelectorAll('[data-action="approve-request"]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        await api(`/api/leave-requests/${button.dataset.id}/approve`, { method: 'POST' });
        showToast('تم اعتماد الطلب', 'success');
        onRefresh();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  container.querySelectorAll('[data-action="reject-request"]').forEach((button) => {
    button.addEventListener('click', () => {
      showRejectReasonModal(button.dataset.id, onRefresh);
    });
  });
}

function showRejectReasonModal(requestId, onRefresh) {
  const modal = document.createElement('div');

  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <div>
          <h3>رفض طلب الإجازة</h3>
          <p>يمكنك كتابة سبب الرفض ليتاح للمجند عند المراجعة. الحقل اختياري.</p>
        </div>
        <button class="modal-close" type="button" aria-label="إغلاق النافذة">&times;</button>
      </div>

      <form id="rejectRequestForm">
        <div class="form-group">
          <label for="rejectReason">سبب الرفض</label>
          <textarea id="rejectReason" rows="4" placeholder="اكتب الملاحظة أو سبب الرفض"></textarea>
        </div>
        <div class="form-actions" style="margin-top: 18px;">
          <button type="submit" class="btn btn-danger">تأكيد الرفض</button>
          <button type="button" class="btn btn-outline" id="cancelRejectModal">إلغاء</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modal);

  const closeModal = () => modal.remove();

  modal.querySelector('.modal-close').addEventListener('click', closeModal);
  modal.querySelector('#cancelRejectModal').addEventListener('click', closeModal);
  modal.addEventListener('click', (event) => {
    if (event.target === modal) closeModal();
  });

  modal.querySelector('#rejectRequestForm').addEventListener('submit', async (event) => {
    event.preventDefault();

    try {
      await api(`/api/leave-requests/${requestId}/reject`, {
        method: 'POST',
        body: JSON.stringify({
          reason: document.getElementById('rejectReason').value.trim()
        })
      });

      showToast('تم رفض الطلب', 'success');
      closeModal();
      onRefresh();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}
