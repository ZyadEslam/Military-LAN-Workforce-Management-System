async function loadAssistants(container) {
  container.innerHTML = renderPageLoading('جارٍ تحميل جدول المعاونين...');

  try {
    const [assistantsRes, scheduleRes] = await Promise.all([
      api('/api/assistants'),
      api('/api/assistants/schedule')
    ]);

    renderAssistantsPage(container, assistantsRes.data || [], scheduleRes.data || []);
  } catch (err) {
    container.innerHTML = `
      ${renderPageIntro({
        kicker: 'إدارة المعاونين',
        title: 'جدولة المساندة الأسبوعية',
        description: 'متابعة توزيع المعاونين وتغطية الأيام المختلفة داخل الأسبوع.'
      })}
      <div class="card">
        ${renderEmptyState('تعذر تحميل البيانات', err.message || 'حدث خطأ أثناء قراءة جدول المعاونين الحالي.')}
      </div>
    `;
  }
}

function renderAssistantsPage(container, assistants, schedule) {
  const state = {
    query: '',
    day: 'all'
  };

  const todayKey = getCurrentDayKey();
  const todaySchedule = schedule.find((day) => day.day === todayKey) || {
    dayAr: DAY_LABELS[todayKey] || 'اليوم',
    assistants: []
  };
  const peakCoverage = schedule.reduce((max, day) => day.assistants.length > max.assistants.length ? day : max, schedule[0] || { assistants: [] });

  const getFiltered = () => assistants.filter((assistant) => {
    const query = state.query.trim().toLowerCase();
    const matchesQuery = !query || [assistant.name, assistant.phone, ...(assistant.workDaysAr || [])]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(query);

    const matchesDay = state.day === 'all' || (assistant.workDays || []).includes(state.day);
    return matchesQuery && matchesDay;
  });

  container.innerHTML = `
    ${renderPageIntro({
      kicker: 'إدارة المعاونين',
      title: 'توزيع المعاونين والتغطية الأسبوعية',
      description: 'عرض واضح لتغطية أيام الأسبوع مع فلترة الأسماء وحالة نوبة اليوم.',
      meta: [
        `إجمالي المعاونين: ${assistants.length}`,
        `معاونو اليوم: ${todaySchedule.assistants.length}`,
        `أعلى تغطية: ${peakCoverage.dayAr || 'غير متاح'}`
      ],
      actions: `
        <button class="btn btn-primary" id="addAssistantBtn">إضافة معاون</button>
        <a class="btn btn-outline" href="#print">طباعة الجدول الأسبوعي</a>
      `
    })}

    ${renderMetricGrid([
      {
        label: 'المعاونون المسجلون',
        value: String(assistants.length),
        caption: 'إجمالي الأفراد داخل جدول المساندة',
        tone: 'neutral'
      },
      {
        label: `تغطية ${todaySchedule.dayAr}`,
        value: String(todaySchedule.assistants.length),
        caption: todaySchedule.assistants.length ? 'معاونون على نوبة اليوم' : 'لا توجد تغطية مسجلة لليوم',
        tone: todaySchedule.assistants.length ? 'success' : 'warning'
      },
      {
        label: 'أيام مغطاة',
        value: String(schedule.filter((day) => day.assistants.length > 0).length),
        caption: 'عدد الأيام التي تحتوي على معاون واحد فأكثر',
        tone: 'info'
      },
      {
        label: 'أعلى يوم كثافة',
        value: String(peakCoverage.assistants?.length || 0),
        caption: peakCoverage.dayAr ? `يوم ${peakCoverage.dayAr}` : 'لا توجد بيانات',
        tone: 'info'
      }
    ])}

    <div class="card">
      <div class="panel-header">
        <div class="panel-title-group">
          <h2>الجدول الأسبوعي</h2>
          <p>توزيع المعاونين على أيام الأسبوع مع إبراز يوم التشغيل الحالي.</p>
        </div>
      </div>
      <div class="schedule-grid">
        ${schedule.map((day) => renderAssistantScheduleDay(day, todayKey)).join('')}
      </div>
    </div>

    <div class="card">
      <div class="table-topbar">
        <div class="panel-title-group">
          <h2>فلترة قائمة المعاونين</h2>
          <p>ابحث بالاسم أو الهاتف أو صَفِّ القائمة حسب يوم العمل.</p>
        </div>
        <span id="assistantsResultCount">${renderStatusPill('0 نتيجة', 'neutral')}</span>
      </div>
      <div class="control-grid">
        <div class="form-group">
          <label for="assistantSearch">بحث سريع</label>
          <input type="search" id="assistantSearch" placeholder="اسم المعاون أو الهاتف" autocomplete="off">
        </div>
        <div class="form-group">
          <label for="assistantDayFilter">يوم العمل</label>
          <select id="assistantDayFilter">
            <option value="all">كل الأيام</option>
            ${Object.entries(DAY_LABELS).map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}
          </select>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="table-topbar">
        <div class="panel-title-group">
          <h2>قائمة المعاونين</h2>
          <p>أيام العمل، حالة نوبة اليوم، وإجراءات التعديل أو الحذف.</p>
        </div>
      </div>
      <div id="assistantsTableContainer">
        ${renderAssistantsTable([], todayKey)}
      </div>
    </div>
  `;

  const updateResults = () => {
    const filtered = getFiltered();
    const countEl = document.getElementById('assistantsResultCount');
    const tableEl = document.getElementById('assistantsTableContainer');

    if (countEl) {
      countEl.innerHTML = renderStatusPill(`${filtered.length} نتيجة`, 'neutral');
    }
    if (tableEl) {
      tableEl.innerHTML = renderAssistantsTable(filtered, todayKey);
      bindAssistantRowActions(container);
    }
  };

  document.getElementById('addAssistantBtn').addEventListener('click', () => showAssistantModal());

  const debouncedSearch = debounce((value) => {
    state.query = value;
    updateResults();
  }, 250);

  document.getElementById('assistantSearch').addEventListener('input', (event) => {
    debouncedSearch(event.target.value);
  });

  document.getElementById('assistantDayFilter').addEventListener('change', (event) => {
    state.day = event.target.value;
    updateResults();
  });

  updateResults();
}

function renderAssistantScheduleDay(day, todayKey) {
  const isToday = day.day === todayKey;
  return `
    <article class="schedule-day">
      <div class="movement-card-header">
        <div>
          <h3>${escapeHtml(day.dayAr)}</h3>
          <p>${day.assistants.length} معاونين</p>
        </div>
        ${renderStatusPill(isToday ? 'اليوم' : 'مجدول', isToday ? 'success' : 'neutral')}
      </div>

      ${day.assistants.length ? `
        <div class="list-stack">
          ${day.assistants.map((assistant) => `
            <div class="list-item">
              <div class="list-item-main">
                <strong>${escapeHtml(assistant.name)}</strong>
                <span>${escapeHtml(assistant.phone || 'بدون هاتف مسجل')}</span>
              </div>
            </div>
          `).join('')}
        </div>
      ` : renderEmptyState('لا توجد تغطية', 'لم يتم إسناد معاونين لهذا اليوم حتى الآن.')}
    </article>
  `;
}

function renderAssistantsTable(assistants, todayKey) {
  if (!assistants.length) {
    return renderEmptyState('لا توجد نتائج مطابقة', 'غيّر معايير الفلترة أو أضف معاوناً جديداً.');
  }

  return `
    <div class="table-wrapper">
      <table class="data-table">
        <thead>
          <tr>
            <th>الاسم</th>
            <th>الهاتف</th>
            <th>أيام العمل</th>
            <th>حالة اليوم</th>
            <th>إجراءات</th>
          </tr>
        </thead>
        <tbody>
          ${assistants.map((assistant) => {
            const isOnDutyToday = (assistant.workDays || []).includes(todayKey);
            return `
              <tr>
                <td>
                  <div class="table-person">
                    <strong>${escapeHtml(assistant.name)}</strong>
                    <span class="table-subtle">معاون مسجل في الجدول الأسبوعي</span>
                  </div>
                </td>
                <td>${escapeHtml(assistant.phone || 'غير مسجل')}</td>
                <td>
                  <div class="tag-row">
                    ${(assistant.workDaysAr || assistant.workDays || []).map((day) => `<span class="tag">${escapeHtml(day)}</span>`).join('')}
                  </div>
                </td>
                <td>${renderStatusPill(isOnDutyToday ? 'على نوبة اليوم' : 'خارج نوبة اليوم', isOnDutyToday ? 'success' : 'neutral')}</td>
                <td>
                  <div class="table-actions">
                    <button class="btn btn-outline btn-sm" data-id="${assistant.id}" data-action="edit">تعديل</button>
                    <button class="btn btn-danger btn-sm" data-id="${assistant.id}" data-action="delete">حذف</button>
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

function bindAssistantRowActions(container) {
  container.querySelectorAll('[data-action="edit"]').forEach((button) => {
    button.addEventListener('click', () => showAssistantModal(button.dataset.id));
  });

  container.querySelectorAll('[data-action="delete"]').forEach((button) => {
    button.addEventListener('click', async () => {
      if (!confirm('هل تريد حذف هذا المعاون من الجدول؟')) return;

      try {
        await api(`/api/assistants/${button.dataset.id}`, { method: 'DELETE' });
        showToast('تم حذف المعاون بنجاح', 'success');
        loadAssistants(container);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function showAssistantModal(id = null) {
  const isEdit = Boolean(id);
  const modal = document.createElement('div');

  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <div>
          <h3>${isEdit ? 'تعديل بيانات المعاون' : 'إضافة معاون جديد'}</h3>
          <p>يجب اختيار ثلاثة أيام عمل لكل معاون حتى يظهر داخل الجدول الأسبوعي بشكل صحيح.</p>
        </div>
        <button class="modal-close" type="button" aria-label="إغلاق النافذة">&times;</button>
      </div>

      <form id="assistantForm">
        <div class="modal-form-grid">
          <div class="form-group">
            <label for="assistantName">الاسم</label>
            <input type="text" id="assistantName" required>
          </div>
          <div class="form-group">
            <label for="assistantPhone">رقم الهاتف</label>
            <input type="text" id="assistantPhone">
          </div>
          <div class="form-group" style="grid-column: 1 / -1;">
            <label>أيام العمل</label>
            <div class="checkbox-grid" id="assistantWorkDays">
              ${Object.entries(DAY_LABELS).map(([key, label]) => `
                <label class="checkbox-card">
                  <input type="checkbox" value="${key}">
                  <span>${label}</span>
                </label>
              `).join('')}
            </div>
          </div>
        </div>

        <p class="inline-note" style="margin-top: 14px;">مطلوب تحديد 3 أيام فقط لكل معاون لضبط الجدول تلقائياً.</p>

        <div class="form-actions" style="margin-top: 18px;">
          <button type="submit" class="btn btn-primary">حفظ البيانات</button>
          <button type="button" class="btn btn-outline" id="cancelAssistantModal">إلغاء</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modal);

  const closeModal = setupAccessibleModal(modal, { initialFocusSelector: '#assistantName' });

  modal.querySelector('.modal-close').addEventListener('click', closeModal);
  modal.querySelector('#cancelAssistantModal').addEventListener('click', closeModal);
  modal.addEventListener('click', (event) => {
    if (event.target === modal) closeModal();
  });

  if (isEdit) {
    api(`/api/assistants/${id}`).then((res) => {
      const assistant = res.data;
      document.getElementById('assistantName').value = assistant.name || '';
      document.getElementById('assistantPhone').value = assistant.phone || '';

      (assistant.workDays || []).forEach((day) => {
        const checkbox = modal.querySelector(`#assistantWorkDays input[value="${day}"]`);
        if (checkbox) checkbox.checked = true;
      });
    }).catch((err) => {
      showToast(err.message, 'error');
      closeModal();
    });
  }

  modal.querySelector('#assistantForm').addEventListener('submit', async (event) => {
    event.preventDefault();

    const selectedDays = Array.from(modal.querySelectorAll('#assistantWorkDays input:checked'))
      .map((checkbox) => checkbox.value);

    if (selectedDays.length !== 3) {
      showToast('يجب اختيار ثلاثة أيام عمل بالضبط لكل معاون', 'error');
      return;
    }

    const payload = {
      name: document.getElementById('assistantName').value.trim(),
      phone: document.getElementById('assistantPhone').value.trim(),
      workDays: selectedDays
    };

    try {
      if (isEdit) {
        await api(`/api/assistants/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } else {
        await api('/api/assistants', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }

      showToast('تم حفظ بيانات المعاون', 'success');
      closeModal();
      loadAssistants(document.getElementById('pageContent'));
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}
