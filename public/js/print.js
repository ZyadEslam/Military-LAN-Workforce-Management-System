async function loadPrint(container) {
  container.innerHTML = renderPageLoading('جارٍ تجهيز مركز التقارير...');

  let analytics = null;
  let schedule = [];
  let pendingCount = 0;

  try {
    const analyticsRes = await api('/api/dashboard/analytics');
    analytics = analyticsRes.data || null;
    schedule = analytics?.assistantSchedule || [];
  } catch {
    analytics = null;
    schedule = [];
  }

  pendingCount = await awaitPendingRequestsCount();

  const todayKey = getCurrentDayKey();
  const todaySchedule = schedule.find((day) => day.day === todayKey) || { dayAr: DAY_LABELS[todayKey] || 'اليوم', assistants: [] };

  container.innerHTML = `
    ${renderPageIntro({
      kicker: 'مركز التقارير',
      title: 'التقارير والطباعة الرسمية',
      description: 'اختَر التقرير المناسب ثم اطبعه مباشرة بصيغة منظمة وجاهزة للأرشفة أو العرض الإداري.',
      meta: [
        analytics ? `الحاضرون اليوم: ${analytics.soldiersPresentToday?.count || 0}` : 'التحليلات غير متاحة حالياً',
        `تغطية المعاونين اليوم: ${todaySchedule.assistants.length}`,
        `تاريخ الطباعة: ${getOperationalDateLabel()}`
      ]
    })}

    ${renderMetricGrid([
      {
        label: 'حاضرون اليوم',
        value: String(analytics?.soldiersPresentToday?.count || 0),
        caption: analytics ? `من إجمالي ${analytics.soldiersPresentToday?.total || 0}` : 'تعذر تحميل التحليلات',
        tone: 'success'
      },
      {
        label: 'إجازات نشطة',
        value: String(analytics?.soldiersOnLeaveToday?.count || 0),
        caption: 'تظهر في تقرير الجاهزية اليومية',
        tone: 'warning'
      },
      {
        label: 'طلبات قيد الانتظار',
        value: String(pendingCount),
        caption: 'ينصح بطباعتها بعد المعالجة النهائية',
        tone: 'danger'
      },
      {
        label: `معاونو ${todaySchedule.dayAr}`,
        value: String(todaySchedule.assistants.length),
        caption: 'يعكس الجدول الأسبوعي الحالي',
        tone: 'info'
      }
    ])}

    <div class="card">
      <div class="panel-header">
        <div class="panel-title-group">
          <h2>مركز إخراج التقارير</h2>
          <p>كل تقرير يطبع بمنطقة مخصصة دون عناصر الواجهة الإدارية.</p>
        </div>
      </div>

      <div class="report-grid">
        <article class="report-card">
          <div>
            <h3>تقرير الإجازات الشهرية</h3>
            <p>تجميع جميع الإجازات المعتمدة خلال شهر محدد مع المدة والنوع.</p>
          </div>
          <div class="form-group">
            <label for="printMonth">الشهر</label>
            <input type="month" id="printMonth" value="${getCurrentMonthValue()}">
          </div>
          <div class="report-actions">
            <button class="btn btn-primary" id="printMonthlyBtn">طباعة التقرير</button>
          </div>
        </article>

        <article class="report-card">
          <div>
            <h3>تقرير الجاهزية اليومية</h3>
            <p>كشف بالحاضرين وعلى الإجازة وفق موقف اليوم التشغيلي.</p>
          </div>
          <div class="report-actions">
            <button class="btn btn-primary" id="printActiveBtn">طباعة التقرير</button>
          </div>
        </article>

        <article class="report-card">
          <div>
            <h3>الجدول الأسبوعي للمعاونين</h3>
            <p>توزيع المعاونين على أيام الأسبوع مع الهواتف وأسماء الأفراد.</p>
          </div>
          <div class="report-actions">
            <button class="btn btn-primary" id="printScheduleBtn">طباعة الجدول</button>
          </div>
        </article>
      </div>
    </div>

    <div id="printArea" class="print-area" style="display:none"></div>
  `;

  const doPrint = () => {
    window.print();
    window.addEventListener('afterprint', () => {
      const printArea = document.getElementById('printArea');
      if (printArea) printArea.style.display = 'none';
    }, { once: true });
  };

  document.getElementById('printMonthlyBtn').addEventListener('click', async () => {
    const [year, month] = document.getElementById('printMonth').value.split('-');
    try {
      const res = await api(`/api/print/monthly-leave/${year}/${month}`);
      renderPrintMonthly(res.data);
      doPrint();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('printActiveBtn').addEventListener('click', async () => {
    try {
      const res = await api('/api/print/active-soldiers');
      renderPrintActive(res.data);
      doPrint();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('printScheduleBtn').addEventListener('click', async () => {
    try {
      const res = await api('/api/print/assistant-schedule');
      renderPrintSchedule(res.data);
      doPrint();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

async function awaitPendingRequestsCount() {
  try {
    const res = await api('/api/leave-requests?status=pending');
    return (res.data || []).length;
  } catch {
    return 0;
  }
}

function renderPrintMonthly(data) {
  const printArea = document.getElementById('printArea');
  printArea.style.display = 'block';
  printArea.innerHTML = `
    <div class="print-header">
      <h1>تقرير الإجازات الشهرية</h1>
      <p>${formatMonthLabel(`${data.year}-${String(data.month).padStart(2, '0')}`)}</p>
    </div>

    <table>
      <thead>
        <tr>
          <th>الاسم</th>
          <th>من</th>
          <th>إلى</th>
          <th>النوع</th>
          <th>عدد الأيام</th>
        </tr>
      </thead>
      <tbody>
        ${(data.leaves || []).map((leave) => `
          <tr>
            <td>${escapeHtml(leave.soldierName || 'مجند محذوف')}</td>
            <td>${escapeHtml(leave.from)}</td>
            <td>${escapeHtml(leave.to)}</td>
            <td>${escapeHtml(leave.type || '-')}</td>
            <td>${escapeHtml(String(leave.days ?? '-'))}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="print-footer">إجمالي السجلات: ${data.total}</div>
  `;
}

function renderPrintActive(data) {
  const printArea = document.getElementById('printArea');
  printArea.style.display = 'block';
  printArea.innerHTML = `
    <div class="print-header">
      <h1>تقرير الجاهزية اليومية</h1>
      <p>${getOperationalDateLabel()}</p>
    </div>

    <h3>الحاضرون (${data.activeCount})</h3>
    <table>
      <thead>
        <tr>
          <th>الاسم</th>
          <th>المهمة</th>
          <th>الهاتف</th>
        </tr>
      </thead>
      <tbody>
        ${(data.active || []).map((soldier) => `
          <tr>
            <td>${escapeHtml(soldier.name)}</td>
            <td>${escapeHtml(soldier.position || '-')}</td>
            <td>${escapeHtml(soldier.phone || '-')}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <h3 style="margin-top: 24px;">في إجازة (${data.onLeaveCount})</h3>
    <table>
      <thead>
        <tr>
          <th>الاسم</th>
          <th>المهمة</th>
          <th>الهاتف</th>
        </tr>
      </thead>
      <tbody>
        ${(data.onLeave || []).map((soldier) => `
          <tr>
            <td>${escapeHtml(soldier.name)}</td>
            <td>${escapeHtml(soldier.position || '-')}</td>
            <td>${escapeHtml(soldier.phone || '-')}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="print-footer">إجمالي القوة: ${data.total}</div>
  `;
}

function renderPrintSchedule(data) {
  const printArea = document.getElementById('printArea');
  printArea.style.display = 'block';
  printArea.innerHTML = `
    <div class="print-header">
      <h1>الجدول الأسبوعي للمعاونين</h1>
      <p>${getOperationalDateLabel()}</p>
    </div>

    <table>
      <thead>
        <tr>
          <th>اليوم</th>
          <th>المعاونون</th>
        </tr>
      </thead>
      <tbody>
        ${(data.schedule || []).map((day) => `
          <tr>
            <td>${escapeHtml(day.dayAr)}</td>
            <td>${(day.assistants || []).map((assistant) => `${escapeHtml(assistant.name)} - ${escapeHtml(assistant.phone || '-')}`).join('، ') || '-'}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="print-footer">يستخدم هذا الجدول لتوزيع المعاونين داخل الأسبوع الحالي.</div>
  `;
}
