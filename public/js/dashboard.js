let dashboardCharts = {};

async function loadDashboard(container) {
  container.innerHTML = renderPageLoading('جارٍ تحميل بيانات مركز العمليات...');

  try {
    const analyticsRes = await api('/api/dashboard/analytics');
    renderDashboard(container, analyticsRes.data || {});
  } catch (err) {
    container.innerHTML = `
      ${renderPageIntro({
        kicker: 'مركز العمليات',
        title: 'نظرة تشغيلية مباشرة',
        description: 'متابعة الحضور اليومي، حركة الإجازات، وجدول المعاونين من لوحة واحدة.'
      })}
      <div class="card">
        ${renderEmptyState('تعذر تحميل لوحة العمليات', err.message || 'حدث خطأ أثناء قراءة البيانات الحالية.')}
      </div>
    `;
  }
}

function renderDashboard(container, analytics) {
  const totalSoldiers = analytics.soldiersPresentToday?.total || 0;
  const presentCount = analytics.soldiersPresentToday?.count || 0;
  const onLeaveCount = analytics.soldiersOnLeaveToday?.count || 0;
  const readinessPercent = analytics.soldiersPresentToday?.percent || 0;
  const pendingRequests = analytics.pendingLeaveRequests || 0;
  const todaySchedule = analytics.assistantsOnDutyToday || {
    dayAr: DAY_LABELS[getCurrentDayKey()] || 'اليوم',
    assistants: []
  };
  const peakLeaveDay = getPeakLeaveDay(analytics.leavesPerDay || []);
  const topLeaveSoldier = (analytics.leaveCountPerSoldier || [])[0];

  if (typeof fetchAndUpdateLeaveRequestsBadge === 'function') {
    fetchAndUpdateLeaveRequestsBadge(pendingRequests);
  }

  container.innerHTML = `
    ${renderPageIntro({
      kicker: 'مركز العمليات',
      title: 'جاهزية القوة والمتابعة اليومية',
      description: 'لوحة تنفيذية تلخص موقف المجندين، طلبات الإجازة، وتغطية المعاونين لسرعة اتخاذ القرار.',
      meta: [
        `تاريخ التشغيل: ${getOperationalDateLabel()}`,
        `طلبات قيد الانتظار: ${pendingRequests}`,
        `المعاونون المسجلون: ${analytics.assistantsTotal || 0}`
      ],
      actions: `
        <a class="btn btn-primary" href="#leave-requests">مراجعة الطلبات</a>
        <a class="btn btn-outline" href="#print">فتح مركز التقارير</a>
      `
    })}

    ${renderMetricGrid([
      {
        label: 'إجمالي المجندين',
        value: String(totalSoldiers),
        caption: 'القوة المسجلة داخل المنظومة',
        tone: 'neutral'
      },
      {
        label: 'الحاضرون اليوم',
        value: String(presentCount),
        caption: `${readinessPercent}% جاهزية تشغيلية`,
        tone: 'success'
      },
      {
        label: 'في إجازة نشطة',
        value: String(onLeaveCount),
        caption: 'يتم احتساب أيام الإجازة الفعلية فقط',
        tone: onLeaveCount > 0 ? 'warning' : 'neutral'
      },
      {
        label: `معاونو ${todaySchedule.dayAr}`,
        value: String(todaySchedule.assistants.length),
        caption: todaySchedule.assistants.length ? 'تغطية اليوم الحالي' : 'لا توجد تغطية مسجلة اليوم',
        tone: todaySchedule.assistants.length ? 'info' : 'neutral'
      },
      {
        label: 'طلبات قيد الانتظار',
        value: String(pendingRequests),
        caption: pendingRequests ? 'تحتاج قرار اعتماد أو رفض' : 'لا توجد طلبات معلقة حالياً',
        tone: pendingRequests ? 'danger' : 'success'
      }
    ])}

    <section class="detail-grid">
      <div class="card">
        <div class="panel-header">
          <div class="panel-title-group">
            <h2>جاهزية حسب نوع التشغيل</h2>
            <p>تفصيل القوة الحالية بين الحضور والإجازات لكل تصنيف تشغيل.</p>
          </div>
          ${renderStatusPill(`${readinessPercent}% جاهزية عامة`, readinessPercent >= 75 ? 'success' : readinessPercent >= 50 ? 'warning' : 'danger')}
        </div>
        <div class="workforce-grid">
          ${['daily', 'period_first', 'period_second'].map((type) => renderWorkTypeCard(type, analytics.byWorkType?.[type])).join('')}
        </div>
      </div>

      <div class="card">
        <div class="panel-header">
          <div class="panel-title-group">
            <h2>مؤشرات تنفيذية</h2>
            <p>أهم الإشارات التي تساعد الضابط المسؤول على قراءة الموقف بسرعة.</p>
          </div>
        </div>
        <div class="list-stack">
          <div class="list-item">
            <div class="list-item-main">
              <strong>أعلى يوم ضغط إجازات هذا الشهر</strong>
              <span>${peakLeaveDay ? `${formatDateShort(peakLeaveDay.date)} بعدد ${peakLeaveDay.count} مجندين` : 'لا توجد بيانات كافية'}</span>
            </div>
            ${renderStatusPill(peakLeaveDay ? `${peakLeaveDay.count} حالات` : 'غير متاح', peakLeaveDay && peakLeaveDay.count > 5 ? 'warning' : 'info')}
          </div>

          <div class="list-item">
            <div class="list-item-main">
              <strong>أكثر المجندين طلباً للإجازات</strong>
              <span>${topLeaveSoldier ? `${escapeHtml(topLeaveSoldier.name)} بعدد ${topLeaveSoldier.count} إجازات مسجلة` : 'لا توجد سجلات إجازات بعد'}</span>
            </div>
            ${renderStatusPill(topLeaveSoldier ? formatWorkType(topLeaveSoldier.workType) : 'لا يوجد', 'neutral')}
          </div>

          <div class="list-item">
            <div class="list-item-main">
              <strong>تغطية المعاونين اليوم</strong>
              <span>${todaySchedule.assistants.length ? todaySchedule.assistants.map((assistant) => escapeHtml(assistant.name)).join('، ') : 'لا يوجد معاونون مسجلون لهذا اليوم.'}</span>
            </div>
            ${renderStatusPill(todaySchedule.dayAr, todaySchedule.assistants.length ? 'success' : 'warning')}
          </div>

          <div class="list-item">
            <div class="list-item-main">
              <strong>سرعة متابعة الطلبات</strong>
              <span>${pendingRequests ? 'يوصى بمراجعة الطلبات المعلقة قبل نهاية اليوم التشغيلي.' : 'لا توجد طلبات تنتظر المعالجة الآن.'}</span>
            </div>
            ${renderStatusPill(pendingRequests ? 'إجراء مطلوب' : 'مستقر', pendingRequests ? 'danger' : 'success')}
          </div>
        </div>
      </div>
    </section>

    <section class="chart-grid">
      <div class="card chart-card">
        <div class="panel-header">
          <div class="panel-title-group">
            <h2>اتجاه الإجازات خلال الشهر</h2>
            <p>متابعة حجم الإجازات اليومية لرصد فترات الضغط.</p>
          </div>
        </div>
        <canvas id="leavesPerDayChart"></canvas>
      </div>

      <div class="card chart-card">
        <div class="panel-header">
          <div class="panel-title-group">
            <h2>أكثر المجندين حصولاً على إجازات</h2>
            <p>أعلى 10 أسماء في عدد الإجازات المعتمدة.</p>
          </div>
        </div>
        <canvas id="leaveCountPerSoldierChart"></canvas>
      </div>
    </section>

    <section class="detail-grid">
      <div class="card">
        <div class="panel-header">
          <div class="panel-title-group">
            <h2>حركة الإجازات اليوم</h2>
            <p>المغادرون اليوم، العائدون اليوم، والعائدون غداً.</p>
          </div>
        </div>
        <div class="movement-grid">
          ${renderMovementCard('مغادرة اليوم', analytics.departedToday || [], 'warning', 'يغادر في بداية الإجازة')}
          ${renderMovementCard('عودة اليوم', analytics.returnedToday || [], 'success', 'تنتهي إجازته اليوم')}
          ${renderMovementCard('عودة الغد', analytics.returnTomorrow || [], 'info', 'يعود في اليوم التالي')}
        </div>
      </div>

      <div class="card">
        <div class="panel-header">
          <div class="panel-title-group">
            <h2>الجدول الأسبوعي للمعاونين</h2>
            <p>خريطة التوزيع خلال الأسبوع مع إبراز يوم التشغيل الحالي.</p>
          </div>
        </div>
        <div class="schedule-grid">
          ${(analytics.assistantSchedule || []).map((day) => renderScheduleDay(day, todaySchedule.day)).join('')}
        </div>
      </div>
    </section>
  `;

  bindDashboardInteractions();
  renderLeavesPerDayChart(analytics.leavesPerDay || []);
  renderLeaveCountPerSoldierChart(analytics.leaveCountPerSoldier || []);
}

function renderWorkTypeCard(type, rawData) {
  const data = rawData || {
    total: 0,
    present: 0,
    onLeave: 0,
    onLeaveList: []
  };
  const readiness = data.total ? Math.round((data.present / data.total) * 100) : 0;
  const tone = readiness >= 75 ? 'success' : readiness >= 50 ? 'warning' : 'danger';
  const listId = `workTypeList-${type}`;

  return `
    <article class="workforce-card">
      <div class="workforce-header">
        <div>
          <h3>${formatWorkType(type)}</h3>
          <p>${data.total} مجنداً داخل هذا التصنيف</p>
        </div>
        ${renderStatusPill(`${readiness}%`, tone)}
      </div>

      <div class="progress-track">
        <span style="width: ${readiness}%"></span>
      </div>

      <div class="mini-stat-row">
        <div class="mini-stat">
          <strong>${data.present}</strong>
          <span>حاضرون</span>
        </div>
        <div class="mini-stat">
          <strong>${data.onLeave}</strong>
          <span>في إجازة</span>
        </div>
      </div>

      ${data.onLeaveList?.length ? `
        <button class="btn btn-outline btn-sm toggle-worktype-list" data-target="${listId}">عرض المجندين في إجازة</button>
        <div class="list-stack hidden list-scroll" id="${listId}">
          ${data.onLeaveList.map((soldier) => `
            <div class="list-item">
              <div class="list-item-main">
                <strong>${escapeHtml(soldier.name)}</strong>
                <span>حتى ${formatDateShort(soldier.leave?.to)}</span>
              </div>
              ${renderStatusPill('إجازة نشطة', 'warning')}
            </div>
          `).join('')}
        </div>
      ` : `<p class="inline-note">لا توجد إجازات نشطة ضمن هذا التصنيف اليوم.</p>`}
    </article>
  `;
}

function renderMovementCard(title, items, tone, subLabel) {
  return `
    <article class="movement-card">
      <div class="movement-card-header">
        <div>
          <h3>${title}</h3>
          <p>${subLabel}</p>
        </div>
        ${renderStatusPill(String(items.length), tone)}
      </div>
      ${items.length ? `
        <div class="list-stack">
          ${items.map((item) => `
            <div class="list-item">
              <div class="list-item-main">
                <strong>${escapeHtml(item.name)}</strong>
                <span>${formatWorkType(item.workType)}${item.to ? ` • حتى ${formatDateShort(item.to)}` : ''}${item.from ? ` • منذ ${formatDateShort(item.from)}` : ''}</span>
              </div>
              ${renderStatusPill(item.type || 'اعتيادية', 'neutral')}
            </div>
          `).join('')}
        </div>
      ` : renderEmptyState('لا توجد حركة', 'لا توجد أسماء ضمن هذا القسم في اليوم الحالي.')}
    </article>
  `;
}

function renderScheduleDay(day, todayKey) {
  const isToday = day.day === todayKey;
  return `
    <article class="schedule-day">
      <div class="movement-card-header">
        <div>
          <h3>${escapeHtml(day.dayAr)}</h3>
          <p>${day.assistants?.length || 0} معاونين</p>
        </div>
        ${renderStatusPill(isToday ? 'اليوم' : 'مجدول', isToday ? 'success' : 'neutral')}
      </div>

      ${day.assistants?.length ? `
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
      ` : renderEmptyState('لا توجد تغطية', 'لم يتم تسجيل معاونين لهذا اليوم حتى الآن.')}
    </article>
  `;
}

function bindDashboardInteractions() {
  document.querySelectorAll('.toggle-worktype-list').forEach((button) => {
    button.addEventListener('click', () => {
      const list = document.getElementById(button.dataset.target);
      if (!list) return;

      list.classList.toggle('hidden');
      button.textContent = list.classList.contains('hidden')
        ? 'عرض المجندين في إجازة'
        : 'إخفاء القائمة';
    });
  });
}

function getPeakLeaveDay(days) {
  if (!days.length) return null;
  return days.reduce((max, day) => day.count > max.count ? day : max, days[0]);
}

function renderLeavesPerDayChart(leavesPerDay) {
  const canvas = document.getElementById('leavesPerDayChart');
  if (!canvas || typeof Chart === 'undefined') return;

  destroyDashboardChart('leavesPerDay');

  const rootStyles = getComputedStyle(document.documentElement);
  const primary = rootStyles.getPropertyValue('--primary').trim() || '#6f7f45';
  const secondary = rootStyles.getPropertyValue('--secondary').trim() || '#b0863f';
  const dim = rootStyles.getPropertyValue('--accent-dim').trim() || '#778276';
  const border = rootStyles.getPropertyValue('--border').trim() || 'rgba(30, 45, 32, 0.12)';

  dashboardCharts.leavesPerDay = new Chart(canvas, {
    type: 'line',
    data: {
      labels: leavesPerDay.map((item) => item.day),
      datasets: [{
        label: 'الإجازات اليومية',
        data: leavesPerDay.map((item) => item.count),
        borderColor: primary,
        backgroundColor: 'rgba(111, 127, 69, 0.12)',
        pointBackgroundColor: secondary,
        pointRadius: 3,
        fill: true,
        tension: 0.35
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: dim }
        }
      },
      scales: {
        x: {
          ticks: { color: dim },
          grid: { color: border }
        },
        y: {
          ticks: { color: dim, precision: 0 },
          grid: { color: border }
        }
      }
    }
  });
}

function renderLeaveCountPerSoldierChart(soldiers) {
  const canvas = document.getElementById('leaveCountPerSoldierChart');
  if (!canvas || typeof Chart === 'undefined') return;

  destroyDashboardChart('leaveCountPerSoldier');

  const rootStyles = getComputedStyle(document.documentElement);
  const primary = rootStyles.getPropertyValue('--primary').trim() || '#6f7f45';
  const secondary = rootStyles.getPropertyValue('--secondary').trim() || '#b0863f';
  const dim = rootStyles.getPropertyValue('--accent-dim').trim() || '#778276';
  const border = rootStyles.getPropertyValue('--border').trim() || 'rgba(30, 45, 32, 0.12)';
  const topTen = soldiers.slice(0, 10);

  dashboardCharts.leaveCountPerSoldier = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: topTen.map((soldier) => soldier.name),
      datasets: [{
        label: 'عدد الإجازات',
        data: topTen.map((soldier) => soldier.count),
        backgroundColor: [primary, primary, primary, primary, secondary, secondary, secondary, secondary, secondary, secondary]
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: 'y',
      plugins: {
        legend: {
          labels: { color: dim }
        }
      },
      scales: {
        x: {
          ticks: { color: dim, precision: 0 },
          grid: { color: border }
        },
        y: {
          ticks: { color: dim },
          grid: { color: 'transparent' }
        }
      }
    }
  });
}

function destroyDashboardChart(key) {
  if (dashboardCharts[key]) {
    dashboardCharts[key].destroy();
    dashboardCharts[key] = null;
  }
}
