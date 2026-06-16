async function loadLeaves(container) {
  container.innerHTML = renderPageLoading('جارٍ تحميل سجل الإجازات...');

  let soldiers = [];
  try {
    const soldiersRes = await api('/api/soldiers');
    soldiers = soldiersRes.data || [];
  } catch {
    soldiers = [];
  }

  const state = {
    month: getCurrentMonthValue(),
    soldierId: '',
    day: ''
  };

  const isAdmin = currentUser.role === 'admin';

  container.innerHTML = `
    ${renderPageIntro({
      kicker: 'سجل الإجازات',
      title: 'الإجازات المعتمدة وموقفها الحالي',
      description: 'فلترة الإجازات حسب الشهر أو المجند أو يوم تشغيل محدد مع مؤشرات لحالة كل إجازة.',
      meta: [
        `شهر العرض: ${formatMonthLabel(state.month)}`,
        isAdmin ? 'تتوفر صلاحية حذف السجل عند الحاجة' : 'عرض فقط للمجند'
      ]
    })}

    <div class="card">
      <div class="table-topbar">
        <div class="panel-title-group">
          <h2>فلترة السجل</h2>
          <p>استخدم الشهر الأساسي ثم ضيّق النتائج باسم مجند أو بيوم تشغيل محدد.</p>
        </div>
      </div>
      <div class="control-grid">
        <div class="form-group">
          <label for="monthFilter">الشهر</label>
          <input type="month" id="monthFilter" value="${state.month}">
        </div>
        <div class="form-group">
          <label for="soldierFilter">المجند</label>
          <select id="soldierFilter">
            <option value="">كل المجندين</option>
            ${soldiers.map((soldier) => `<option value="${soldier.id}">${escapeHtml(soldier.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label for="dayFilter">يوم التشغيل</label>
          <input type="date" id="dayFilter">
        </div>
      </div>
      <div class="form-actions">
        <button class="btn btn-primary" id="applyLeavesFilters">تطبيق الفلاتر</button>
        <button class="btn btn-outline" id="resetLeavesFilters" type="button">إعادة الضبط</button>
      </div>
    </div>

    <div id="leavesSummary"></div>

    <div class="card">
      <div class="table-topbar">
        <div class="panel-title-group">
          <h2>قائمة الإجازات</h2>
          <p>السجلات المعتمدة مع مدة الإجازة والحالة التشغيلية الحالية.</p>
        </div>
      </div>
      <div id="leavesList">${renderPageLoading('جارٍ تحميل السجلات...')}</div>
    </div>
  `;

  const monthFilter = document.getElementById('monthFilter');
  const soldierFilter = document.getElementById('soldierFilter');
  const dayFilter = document.getElementById('dayFilter');

  const fetchLeaves = async () => {
    const summaryEl = document.getElementById('leavesSummary');
    const listEl = document.getElementById('leavesList');

    listEl.innerHTML = renderPageLoading('جارٍ تحديث السجلات...');

    const params = new URLSearchParams();
    const [year, month] = (state.month || '').split('-');

    if (year && month) {
      params.set('year', year);
      params.set('month', month);
    }
    if (state.soldierId) params.set('soldierId', state.soldierId);
    if (state.day) params.set('date', state.day);

    try {
      const res = await api(`/api/leaves${params.toString() ? `?${params.toString()}` : ''}`);
      const leaves = res.data || [];
      const referenceDate = state.day || getTodayISO();

      summaryEl.innerHTML = renderLeavesSummary(leaves, referenceDate);
      listEl.innerHTML = renderLeavesTable(leaves, referenceDate, isAdmin);
      bindLeaveActions(container, fetchLeaves);
    } catch (err) {
      summaryEl.innerHTML = '';
      listEl.innerHTML = renderEmptyState('تعذر تحميل السجلات', err.message || 'حدث خطأ أثناء قراءة بيانات الإجازات.');
    }
  };

  document.getElementById('applyLeavesFilters').addEventListener('click', () => {
    state.month = monthFilter.value;
    state.soldierId = soldierFilter.value;
    state.day = dayFilter.value;
    fetchLeaves();
  });

  document.getElementById('resetLeavesFilters').addEventListener('click', () => {
    state.month = getCurrentMonthValue();
    state.soldierId = '';
    state.day = '';

    monthFilter.value = state.month;
    soldierFilter.value = '';
    dayFilter.value = '';

    fetchLeaves();
  });

  fetchLeaves();
}

function renderLeavesSummary(leaves, referenceDate) {
  const stats = leaves.reduce((acc, leave) => {
    const status = getLeaveOperationalState(leave, referenceDate);
    acc.total += 1;
    if (status.key === 'active') acc.active += 1;
    if (status.key === 'departure_today') acc.departing += 1;
    if (status.key === 'return_today') acc.returning += 1;
    return acc;
  }, {
    total: 0,
    active: 0,
    departing: 0,
    returning: 0
  });

  return renderMetricGrid([
    {
      label: 'إجمالي السجلات',
      value: String(stats.total),
      caption: `مرجع المتابعة: ${formatDateShort(referenceDate)}`,
      tone: 'neutral'
    },
    {
      label: 'إجازات نشطة',
      value: String(stats.active),
      caption: 'الإجازات السارية في يوم المتابعة المحدد',
      tone: stats.active ? 'warning' : 'success'
    },
    {
      label: 'مغادرة اليوم',
      value: String(stats.departing),
      caption: 'تبدأ إجازتهم في يوم المتابعة المحدد',
      tone: stats.departing ? 'info' : 'neutral'
    },
    {
      label: 'عودة اليوم',
      value: String(stats.returning),
      caption: 'تنتهي إجازتهم في يوم المتابعة المحدد',
      tone: stats.returning ? 'success' : 'neutral'
    }
  ]);
}

function renderLeavesTable(leaves, referenceDate, isAdmin) {
  if (!leaves.length) {
    return renderEmptyState('لا توجد إجازات مطابقة', 'غيّر الفلاتر الحالية أو اختر شهراً آخر لعرض السجلات.');
  }

  return `
    <div class="table-wrapper">
      <table class="data-table">
        <thead>
          <tr>
            <th>المجند</th>
            <th>الفترة</th>
            <th>عدد الأيام</th>
            <th>النوع</th>
            <th>الحالة التشغيلية</th>
            ${isAdmin ? '<th>إجراءات</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${leaves.map((leave) => {
            const status = getLeaveOperationalState(leave, referenceDate);
            return `
              <tr>
                <td>
                  <div class="table-person">
                    <strong>${escapeHtml(leave.soldierName || 'مجند محذوف')}</strong>
                    <span class="table-subtle">اعتماد مرجع: ${formatDateShort(referenceDate)}</span>
                  </div>
                </td>
                <td>
                  <div class="table-person">
                    <strong>من ${formatDateShort(leave.from)}</strong>
                    <span class="table-subtle">إلى ${formatDateShort(leave.to)}</span>
                  </div>
                </td>
                <td>${escapeHtml(String(leave.leaveDays ?? '-'))}</td>
                <td>${renderStatusPill(leave.type || 'اعتيادية', 'neutral')}</td>
                <td>${renderStatusPill(status.label, status.tone)}</td>
                ${isAdmin ? `
                  <td>
                    <div class="table-actions">
                      <button class="btn btn-danger btn-sm" data-id="${leave.id}" data-action="delete-leave">حذف</button>
                    </div>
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

function getLeaveOperationalState(leave, referenceDate) {
  if (referenceDate === leave.from) {
    return { key: 'departure_today', label: 'مغادرة اليوم', tone: 'info' };
  }

  if (referenceDate === leave.to) {
    return { key: 'return_today', label: 'عودة اليوم', tone: 'success' };
  }

  if (referenceDate > leave.from && referenceDate < leave.to) {
    return { key: 'active', label: 'إجازة نشطة', tone: 'warning' };
  }

  if (referenceDate < leave.from) {
    return { key: 'upcoming', label: 'قادمة', tone: 'neutral' };
  }

  return { key: 'completed', label: 'منتهية', tone: 'neutral' };
}

function bindLeaveActions(container, onRefresh) {
  container.querySelectorAll('[data-action="delete-leave"]').forEach((button) => {
    button.addEventListener('click', async () => {
      if (!confirm('هل تريد حذف سجل الإجازة هذا؟')) return;

      try {
        await api(`/api/leaves/${button.dataset.id}`, { method: 'DELETE' });
        showToast('تم حذف سجل الإجازة', 'success');
        onRefresh();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}
