const SOLDIER_POSITIONS = [
  'صيانة',
  'مستحدثة',
  'كارنيهات',
  'شهادات',
  'عسكري مكتب',
  'عمالة'
];

async function loadSoldiers(container) {
  container.innerHTML = renderPageLoading('جارٍ تحميل بيانات المجندين...');

  try {
    const today = getTodayISO();
    const [soldiersRes, leavesRes] = await Promise.all([
      api('/api/soldiers'),
      api(`/api/leaves?date=${today}`)
    ]);

    const soldiers = soldiersRes.data || [];
    const leaveMap = new Map((leavesRes.data || []).map((leave) => [leave.soldierId, leave]));

    renderSoldiersPage(container, soldiers, leaveMap);
  } catch (err) {
    container.innerHTML = `
      ${renderPageIntro({
        kicker: 'إدارة المجندين',
        title: 'سجل القوة الأساسية',
        description: 'إدارة بيانات المجندين والحالة التشغيلية اليومية من شاشة واحدة.'
      })}
      <div class="card">
        ${renderEmptyState('تعذر تحميل السجل', err.message || 'حدث خطأ أثناء قراءة البيانات الحالية.')}
      </div>
    `;
  }
}

function renderSoldiersPage(container, soldiers, leaveMap) {
  const state = {
    query: '',
    workType: 'all',
    position: 'all',
    status: 'all'
  };

  const positions = Array.from(new Set(soldiers.map((soldier) => soldier.position).filter(Boolean)));
  const totalSoldiers = soldiers.length;
  const onLeaveCount = leaveMap.size;
  const presentCount = totalSoldiers - onLeaveCount;

  const getFiltered = () => soldiers.filter((soldier) => {
    const query = state.query.trim().toLowerCase();
    const leave = leaveMap.get(soldier.id);
    const status = leave ? 'on_leave' : 'present';
    const searchTarget = [soldier.name, soldier.username, soldier.phone, soldier.education]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return (!query || searchTarget.includes(query))
      && (state.workType === 'all' || (soldier.workType || 'daily') === state.workType)
      && (state.position === 'all' || soldier.position === state.position)
      && (state.status === 'all' || state.status === status);
  });

  container.innerHTML = `
    ${renderPageIntro({
      kicker: 'إدارة المجندين',
      title: 'قائمة المجندين والحالة اليومية',
      description: 'فلترة فورية للحالة التشغيلية والبيانات الأساسية للمجندين مع وصول مباشر للتعديل والإضافة.',
      meta: [
        `إجمالي القوة: ${totalSoldiers}`,
        `الحاضرون اليوم: ${presentCount}`,
        `في إجازة نشطة: ${onLeaveCount}`
      ],
      actions: `
        <button class="btn btn-primary" id="addSoldierBtn">إضافة مجند</button>
        <a class="btn btn-outline" href="#print">طباعة تقرير القوة</a>
      `
    })}

    ${renderMetricGrid([
      {
        label: 'القوة المسجلة',
        value: String(totalSoldiers),
        caption: 'عدد المجندين داخل النظام',
        tone: 'neutral'
      },
      {
        label: 'جاهزية اليوم',
        value: String(presentCount),
        caption: totalSoldiers ? `${Math.round((presentCount / totalSoldiers) * 100)}% من القوة` : 'لا توجد بيانات',
        tone: 'success'
      },
      {
        label: 'إجازات نشطة',
        value: String(onLeaveCount),
        caption: onLeaveCount ? 'تحتاج متابعة زمن العودة' : 'لا توجد إجازات اليوم',
        tone: onLeaveCount ? 'warning' : 'neutral'
      },
      {
        label: 'التخصصات المسجلة',
        value: String(positions.length),
        caption: 'عدد المهام أو التوظيفات المختلفة',
        tone: 'info'
      }
    ])}

    <div class="card">
      <div class="table-topbar">
        <div class="panel-title-group">
          <h2>فلترة القوة</h2>
          <p>ابحث بالاسم أو اسم المستخدم أو الهاتف، ثم صفِّ النتائج حسب التصنيف أو الحالة.</p>
        </div>
        <span id="soldiersResultCount">${renderStatusPill('0 نتيجة', 'neutral')}</span>
      </div>
      <div class="control-grid">
        <div class="form-group">
          <label for="soldierSearch">بحث سريع</label>
          <input type="search" id="soldierSearch" placeholder="اسم المجند أو اسم المستخدم أو الهاتف" autocomplete="off">
        </div>
        <div class="form-group">
          <label for="soldierWorkTypeFilter">نوع التشغيل</label>
          <select id="soldierWorkTypeFilter">
            <option value="all">كل الأنواع</option>
            <option value="daily">التشغيل اليومي</option>
            <option value="period_first">الدفع الأول</option>
            <option value="period_second">الدفع الثاني</option>
          </select>
        </div>
        <div class="form-group">
          <label for="soldierPositionFilter">المهمة</label>
          <select id="soldierPositionFilter">
            <option value="all">كل المهام</option>
            ${positions.map((position) => `<option value="${escapeHtml(position)}">${escapeHtml(position)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label for="soldierStatusFilter">الحالة</label>
          <select id="soldierStatusFilter">
            <option value="all">كل الحالات</option>
            <option value="present">على القوة</option>
            <option value="on_leave">في إجازة</option>
          </select>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="table-topbar">
        <div class="panel-title-group">
          <h2>سجل المجندين</h2>
          <p>البيانات الأساسية مع الحالة الحالية وإمكانية التعديل أو الحذف.</p>
        </div>
      </div>
      <div id="soldiersTableContainer">
        ${renderSoldiersTable([], leaveMap)}
      </div>
    </div>
  `;

  const updateResults = () => {
    const filtered = getFiltered();
    const countEl = document.getElementById('soldiersResultCount');
    const tableEl = document.getElementById('soldiersTableContainer');

    if (countEl) {
      countEl.innerHTML = renderStatusPill(`${filtered.length} نتيجة`, 'neutral');
    }
    if (tableEl) {
      tableEl.innerHTML = renderSoldiersTable(filtered, leaveMap);
      bindSoldierRowActions(container);
    }
  };

  document.getElementById('addSoldierBtn').addEventListener('click', () => showSoldierModal());

  const debouncedSearch = debounce((value) => {
    state.query = value;
    updateResults();
  }, 250);

  document.getElementById('soldierSearch').addEventListener('input', (event) => {
    debouncedSearch(event.target.value);
  });

  document.getElementById('soldierWorkTypeFilter').addEventListener('change', (event) => {
    state.workType = event.target.value;
    updateResults();
  });

  document.getElementById('soldierPositionFilter').addEventListener('change', (event) => {
    state.position = event.target.value;
    updateResults();
  });

  document.getElementById('soldierStatusFilter').addEventListener('change', (event) => {
    state.status = event.target.value;
    updateResults();
  });

  updateResults();
}

function renderSoldiersTable(soldiers, leaveMap) {
  if (!soldiers.length) {
    return renderEmptyState('لا توجد نتائج مطابقة', 'جرّب تغيير الفلاتر أو إضافة مجند جديد إلى السجل.');
  }

  return `
    <div class="table-wrapper">
      <table class="data-table">
        <thead>
          <tr>
            <th>الاسم</th>
            <th>نوع التشغيل</th>
            <th>المهمة</th>
            <th>الحالة الحالية</th>
            <th>تاريخ الرديف</th>
            <th>الهاتف</th>
            <th>إجراءات</th>
          </tr>
        </thead>
        <tbody>
          ${soldiers.map((soldier) => {
            const leave = leaveMap.get(soldier.id);
            return `
              <tr>
                <td>
                  <div class="table-person">
                    <strong>${escapeHtml(soldier.name)}</strong>
                    <span class="table-subtle">اسم المستخدم: ${escapeHtml(soldier.username)}</span>
                    <span class="table-subtle">${escapeHtml(soldier.education || 'بدون مؤهل مسجل')}</span>
                  </div>
                </td>
                <td>${renderStatusPill(formatWorkType(soldier.workType || 'daily'), 'info')}</td>
                <td>${escapeHtml(soldier.position || '-')}</td>
                <td>${renderSoldierStatus(leave)}</td>
                <td>${formatDateShort(soldier.conscriptionDate)}</td>
                <td>${escapeHtml(soldier.phone || 'غير مسجل')}</td>
                <td>
                  <div class="table-actions">
                    <button class="btn btn-outline btn-sm" data-id="${soldier.id}" data-action="edit">تعديل</button>
                    <button class="btn btn-danger btn-sm" data-id="${soldier.id}" data-action="delete">حذف</button>
                  </div>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderSoldierStatus(leave) {
  if (!leave) {
    return renderStatusPill('على القوة', 'success');
  }

  return `
    <div class="table-person">
      ${renderStatusPill('في إجازة', 'warning')}
      <span class="table-subtle">العودة: ${formatDateShort(leave.to)}</span>
    </div>
  `;
}

function bindSoldierRowActions(container) {
  container.querySelectorAll('[data-action="edit"]').forEach((button) => {
    button.addEventListener('click', () => showSoldierModal(button.dataset.id));
  });

  container.querySelectorAll('[data-action="delete"]').forEach((button) => {
    button.addEventListener('click', async () => {
      if (!confirm('هل تريد حذف هذا المجند وكل السجلات المرتبطة به؟')) return;

      try {
        await api(`/api/soldiers/${button.dataset.id}`, { method: 'DELETE' });
        showToast('تم حذف المجند بنجاح', 'success');
        loadSoldiers(container);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function showSoldierModal(id = null) {
  const isEdit = Boolean(id);
  const modal = document.createElement('div');

  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <div>
          <h3>${isEdit ? 'تعديل بيانات المجند' : 'إضافة مجند جديد'}</h3>
          <p>أدخل البيانات الأساسية التي ستظهر في المتابعة اليومية والتقارير.</p>
        </div>
        <button class="modal-close" type="button" aria-label="إغلاق النافذة">&times;</button>
      </div>

      <form id="soldierForm">
        <div class="modal-form-grid">
          <div class="form-group">
            <label for="soldierName">الاسم بالكامل</label>
            <input type="text" id="soldierName" required>
          </div>
          <div class="form-group">
            <label for="soldierUsername">اسم المستخدم</label>
            <input type="text" id="soldierUsername" required ${isEdit ? 'readonly' : ''}>
          </div>
          <div class="form-group">
            <label for="soldierPassword">كلمة المرور ${isEdit ? '(اتركها فارغة للإبقاء على الحالية)' : ''}</label>
            <input type="password" id="soldierPassword" ${isEdit ? '' : 'required'}>
          </div>
          <div class="form-group">
            <label for="soldierPosition">المهمة</label>
            <select id="soldierPosition" required>
              <option value="">اختر المهمة</option>
              ${SOLDIER_POSITIONS.map((position) => `<option value="${escapeHtml(position)}">${escapeHtml(position)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label for="soldierConscription">تاريخ الرديف</label>
            <input type="date" id="soldierConscription" required>
          </div>
          <div class="form-group">
            <label for="soldierPhone">رقم الهاتف</label>
            <input type="text" id="soldierPhone">
          </div>
          <div class="form-group" style="grid-column: 1 / -1;">
            <label for="soldierEducation">المؤهل</label>
            <input type="text" id="soldierEducation">
          </div>
          <div class="form-group" style="grid-column: 1 / -1;">
            <label for="soldierWorkType">نوع التشغيل</label>
            <select id="soldierWorkType">
              <option value="daily">التشغيل اليومي</option>
              <option value="period_first">الدفع الأول</option>
              <option value="period_second">الدفع الثاني</option>
            </select>
          </div>
        </div>

        <p class="inline-note" style="margin-top: 14px;">يُستخدم نوع التشغيل داخل لوحة الجاهزية والتقارير المطبوعة.</p>

        <div class="form-actions" style="margin-top: 18px;">
          <button type="submit" class="btn btn-primary">حفظ البيانات</button>
          <button type="button" class="btn btn-outline" id="cancelSoldierModal">إلغاء</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modal);

  const closeModal = setupAccessibleModal(modal, { initialFocusSelector: '#soldierName' });

  modal.querySelector('.modal-close').addEventListener('click', closeModal);
  modal.querySelector('#cancelSoldierModal').addEventListener('click', closeModal);
  modal.addEventListener('click', (event) => {
    if (event.target === modal) closeModal();
  });

  if (isEdit) {
    api(`/api/soldiers/${id}`).then((res) => {
      const soldier = res.data;
      document.getElementById('soldierName').value = soldier.name || '';
      document.getElementById('soldierUsername').value = soldier.username || '';
      document.getElementById('soldierPosition').value = soldier.position || '';
      document.getElementById('soldierConscription').value = soldier.conscriptionDate || '';
      document.getElementById('soldierPhone').value = soldier.phone || '';
      document.getElementById('soldierEducation').value = soldier.education || '';
      document.getElementById('soldierWorkType').value = soldier.workType || 'daily';
    }).catch((err) => {
      showToast(err.message, 'error');
      closeModal();
    });
  }

  modal.querySelector('#soldierForm').addEventListener('submit', async (event) => {
    event.preventDefault();

    const payload = {
      name: document.getElementById('soldierName').value.trim(),
      username: document.getElementById('soldierUsername').value.trim(),
      position: document.getElementById('soldierPosition').value,
      conscriptionDate: document.getElementById('soldierConscription').value,
      phone: document.getElementById('soldierPhone').value.trim(),
      education: document.getElementById('soldierEducation').value.trim(),
      workType: document.getElementById('soldierWorkType').value
    };

    const password = document.getElementById('soldierPassword').value;
    if (password) payload.password = password;

    try {
      if (isEdit) {
        await api(`/api/soldiers/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } else {
        await api('/api/soldiers', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }

      showToast('تم حفظ بيانات المجند', 'success');
      closeModal();
      loadSoldiers(document.getElementById('pageContent'));
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}
