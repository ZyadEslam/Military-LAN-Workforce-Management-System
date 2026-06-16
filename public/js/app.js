let currentUser = null;

const APP_INFO = {
  name: 'منظومة حضور وإدارة الأفراد',
  tagline: 'إدارة المجندين والمعاونين والإجازات داخل الشبكة المحلية',
  unit: 'مركز متابعة القوة'
};

const ROLE_LABELS = {
  admin: 'الضابط المسؤول',
  soldier: 'حساب مجند'
};

const WORK_TYPE_LABELS = {
  daily: 'التشغيل اليومي',
  period_first: 'الدفع الأول',
  period_second: 'الدفع الثاني'
};

const DAY_LABELS = {
  saturday: 'السبت',
  sunday: 'الأحد',
  monday: 'الاثنين',
  tuesday: 'الثلاثاء',
  wednesday: 'الأربعاء',
  thursday: 'الخميس',
  friday: 'الجمعة'
};

const PAGE_META = {
  dashboard: {
    title: 'مركز العمليات',
    subtitle: 'الحضور والجاهزية والتوزيع اليومي'
  },
  leaves: {
    title: 'سجل الإجازات',
    subtitle: 'متابعة الإجازات المعتمدة وحالتها التشغيلية'
  },
  'leave-requests': {
    title: 'طلبات الإجازة',
    subtitle: 'اعتماد الطلبات ومتابعة الحالة'
  },
  soldiers: {
    title: 'إدارة المجندين',
    subtitle: 'البيانات الأساسية، حالة الحضور، وتصنيف التشغيل'
  },
  assistants: {
    title: 'إدارة المعاونين',
    subtitle: 'تغطية الأيام الأسبوعية وتوزيع المساندة'
  },
  print: {
    title: 'مركز التقارير والطباعة',
    subtitle: 'تقارير جاهزة للاعتماد والطباعة'
  },
  'change-password': {
    title: 'إعدادات الأمان',
    subtitle: 'تحديث كلمة المرور لحساب الإدارة'
  }
};

async function initApp() {
  const token = localStorage.getItem('token');
  const userStr = localStorage.getItem('user');

  if (!token || !userStr) {
    window.location.href = '/login.html';
    return;
  }

  try {
    const res = await api('/api/auth/me');
    if (res.success && res.data) {
      currentUser = res.data.user;
    } else {
      window.location.href = '/login.html';
      return;
    }
  } catch {
    window.location.href = '/login.html';
    return;
  }

  renderLayout();

  if (typeof initSocket === 'function') initSocket();
  if (currentUser.role === 'admin') fetchAndUpdateLeaveRequestsBadge();

  loadPage(getPageFromHash());
}

async function fetchAndUpdateLeaveRequestsBadge(pendingCount) {
  if (typeof pendingCount === 'number') {
    updateLeaveRequestsBadge(pendingCount);
    return;
  }

  try {
    const res = await api('/api/leave-requests?status=pending');
    updateLeaveRequestsBadge((res.data || []).length);
  } catch {
    updateLeaveRequestsBadge(0);
  }
}

function updateLeaveRequestsBadge(count) {
  const badge = document.getElementById('leaveRequestsBadge');
  if (!badge) return;

  if (count > 0) {
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.style.display = 'inline-flex';
    badge.setAttribute('aria-label', `يوجد ${count} طلبات إجازة قيد الانتظار`);
  } else {
    badge.textContent = '';
    badge.style.display = 'none';
    badge.removeAttribute('aria-label');
  }
}

function getPageFromHash() {
  return window.location.hash.slice(1) || (currentUser?.role === 'soldier' ? 'leave-requests' : 'dashboard');
}

function getNavItems() {
  if (currentUser?.role === 'soldier') {
    return [
      {
        page: 'leave-requests',
        label: 'طلباتي',
        caption: 'تقديم الطلبات ومتابعة حالتها'
      }
    ];
  }

  return [
    {
      page: 'dashboard',
      label: 'مركز العمليات',
      caption: 'الحضور والجاهزية اليومية'
    },
    {
      page: 'leave-requests',
      label: 'طلبات الإجازة',
      caption: 'اعتماد ومراجعة الطلبات',
      badgeId: 'leaveRequestsBadge'
    },
    {
      page: 'leaves',
      label: 'سجل الإجازات',
      caption: 'الإجازات المعتمدة والحركة'
    },
    {
      page: 'soldiers',
      label: 'المجندون',
      caption: 'البيانات والتصنيف التشغيلي'
    },
    {
      page: 'assistants',
      label: 'المعاونون',
      caption: 'التغطية الأسبوعية والهواتف'
    },
    {
      page: 'print',
      label: 'التقارير',
      caption: 'الطباعة والكشوف الرسمية'
    },
    {
      page: 'change-password',
      label: 'الأمان',
      caption: 'تحديث كلمة المرور'
    }
  ];
}

function renderLayout() {
  const navItems = getNavItems();
  const displayName = getUserDisplayName();

  document.body.innerHTML = `
    <div class="app-layout">
      <aside class="sidebar" id="appSidebar">
        <div class="sidebar-header">
          <div class="brand-mark" aria-hidden="true">
            <span></span>
          </div>
          <div class="brand-copy">
            <p class="brand-kicker">${APP_INFO.unit}</p>
            <h1>${APP_INFO.name}</h1>
            <p>${APP_INFO.tagline}</p>
          </div>
        </div>

        <div class="sidebar-section-title">التنقل التشغيلي</div>
        <nav class="sidebar-nav">
          ${navItems.map((item, index) => `
            <a href="#${item.page}" class="nav-link" data-page="${item.page}">
              <span class="nav-index">${String(index + 1).padStart(2, '0')}</span>
              <span class="nav-copy">
                <strong>${item.label}</strong>
                <small>${item.caption}</small>
              </span>
              ${item.badgeId ? `<span class="nav-badge" id="${item.badgeId}"></span>` : ''}
            </a>
          `).join('')}
        </nav>

        <div class="sidebar-footer">
          <div class="sidebar-user-card">
            <div class="user-avatar">${escapeHtml(getUserInitials())}</div>
            <div class="user-copy">
              <strong>${escapeHtml(displayName)}</strong>
              <span>${escapeHtml(getRoleLabel(currentUser?.role))}</span>
            </div>
          </div>
          <button class="btn btn-ghost btn-logout" id="logoutBtn">تسجيل الخروج</button>
        </div>
      </aside>

      <button class="sidebar-overlay" id="sidebarOverlay" aria-label="إغلاق القائمة"></button>

      <main class="main-content">
        <header class="topbar">
          <div class="topbar-main">
            <button class="mobile-nav-toggle" id="sidebarToggle" aria-label="فتح القائمة الجانبية">
              <span></span>
              <span></span>
              <span></span>
            </button>
            <div>
              <p class="topbar-kicker" id="topbarSubtitle">${APP_INFO.tagline}</p>
              <h2 class="topbar-title" id="topbarTitle">${APP_INFO.name}</h2>
            </div>
          </div>

          <div class="topbar-status">
            <span class="info-chip">${getOperationalDateLabel()}</span>
            <span class="status-pill tone-success">اتصال محلي آمن</span>
          </div>
        </header>

        <section class="content-shell" id="pageContent">
          ${renderPageLoading('جارٍ تجهيز بيئة العمل...')}
        </section>
      </main>
    </div>
    <div id="toastContainer" class="toast-container"></div>
  `;

  bindLayoutEvents();
}

function bindLayoutEvents() {
  document.querySelectorAll('.nav-link').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const page = link.dataset.page;
      window.location.hash = page;
      loadPage(page);
      if (window.innerWidth <= 960) {
        closeSidebar();
      }
    });
  });

  const sidebarToggle = document.getElementById('sidebarToggle');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const logoutBtn = document.getElementById('logoutBtn');

  if (sidebarToggle) {
    sidebarToggle.addEventListener('click', () => toggleSidebar());
  }

  if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', () => closeSidebar());
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      clearAuth();
      window.location.href = '/login.html';
    });
  }

  window.addEventListener('hashchange', () => {
    loadPage(getPageFromHash());
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 960) {
      closeSidebar();
    }
  });
}

function toggleSidebar(forceState) {
  const shouldOpen = typeof forceState === 'boolean'
    ? forceState
    : !document.body.classList.contains('sidebar-open');

  document.body.classList.toggle('sidebar-open', shouldOpen);
}

function closeSidebar() {
  toggleSidebar(false);
}

function syncNavigation(page) {
  document.querySelectorAll('.nav-link').forEach((link) => {
    const isActive = link.dataset.page === page;
    link.classList.toggle('active', isActive);
    if (isActive) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

function syncTopbar(page) {
  const meta = PAGE_META[page] || PAGE_META.dashboard;
  const title = document.getElementById('topbarTitle');
  const subtitle = document.getElementById('topbarSubtitle');

  if (title) title.textContent = meta.title;
  if (subtitle) subtitle.textContent = meta.subtitle;

  document.title = `${meta.title} | ${APP_INFO.name}`;
}

function loadPage(page) {
  const content = document.getElementById('pageContent');
  if (!content) return;

  if (currentUser?.role === 'soldier' && page !== 'leave-requests') {
    window.location.hash = 'leave-requests';
    page = 'leave-requests';
  }

  const loaders = {
    dashboard: loadDashboard,
    leaves: loadLeaves,
    'leave-requests': loadLeaveRequests,
    soldiers: loadSoldiers,
    assistants: loadAssistants,
    print: loadPrint,
    'change-password': loadChangePassword
  };

  const fallbackLoader = currentUser?.role === 'soldier' ? loadLeaveRequests : loadDashboard;
  const loader = loaders[page] || fallbackLoader;

  syncNavigation(page);
  syncTopbar(page);
  closeSidebar();

  loader(content);
}

function refreshCurrentPage() {
  loadPage(getPageFromHash());
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getRoleLabel(role) {
  return ROLE_LABELS[role] || 'مستخدم';
}

function getUserDisplayName() {
  return currentUser?.name || currentUser?.username || 'مستخدم النظام';
}

function getUserInitials() {
  const parts = getUserDisplayName().trim().split(/\s+/).filter(Boolean).slice(0, 2);
  return (parts.map((part) => part[0]).join('') || 'U').toUpperCase();
}

function getTodayISO() {
  const now = new Date();
  const local = new Date(now.getTime() - (now.getTimezoneOffset() * 60000));
  return local.toISOString().slice(0, 10);
}

function getCurrentMonthValue() {
  return getTodayISO().slice(0, 7);
}

function getCurrentDayKey() {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date()).toLowerCase();
}

function getOperationalDateLabel() {
  return new Intl.DateTimeFormat('ar-EG', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(new Date());
}

function formatDateArabic(value, options = { day: 'numeric', month: 'long', year: 'numeric' }) {
  if (!value) return '-';

  const parts = String(value).split('-').map(Number);
  const date = parts.length === 3 && parts.every((part) => Number.isFinite(part))
    ? new Date(parts[0], parts[1] - 1, parts[2])
    : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('ar-EG', options).format(date);
}

function formatDateShort(value) {
  return formatDateArabic(value, { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateTimeArabic(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat('ar-EG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(date);
}

function formatMonthLabel(value) {
  if (!value) return '-';
  const [year, month] = String(value).split('-').map(Number);
  if (!year || !month) return value;
  return new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));
}

function formatWorkType(value) {
  return WORK_TYPE_LABELS[value] || value || 'غير محدد';
}

function renderStatusPill(label, tone = 'neutral') {
  return `<span class="status-pill tone-${tone}">${escapeHtml(label)}</span>`;
}

function renderInfoChip(label) {
  return `<span class="info-chip">${escapeHtml(label)}</span>`;
}

function renderPageLoading(message = 'جارٍ تحميل البيانات...') {
  return `
    <div class="card loading-card">
      <div class="loading-spinner" aria-hidden="true"></div>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}

function renderPageIntro({ kicker, title, description, meta = [], actions = '' }) {
  return `
    <section class="page-intro card">
      <div class="page-intro-main">
        ${kicker ? `<span class="page-kicker">${escapeHtml(kicker)}</span>` : ''}
        <h1>${escapeHtml(title)}</h1>
        <p>${escapeHtml(description)}</p>
        ${meta.length ? `<div class="page-meta-row">${meta.map(renderInfoChip).join('')}</div>` : ''}
      </div>
      ${actions ? `<div class="page-actions">${actions}</div>` : ''}
    </section>
  `;
}

function renderMetricGrid(items) {
  return `
    <section class="metric-grid">
      ${items.map((item) => `
        <article class="metric-card metric-${item.tone || 'neutral'}">
          <div class="metric-title-row">
            <span class="metric-label">${escapeHtml(item.label)}</span>
            ${item.badge ? `<span class="metric-badge">${escapeHtml(item.badge)}</span>` : ''}
          </div>
          <div class="metric-value">${escapeHtml(item.value)}</div>
          ${item.caption ? `<p class="metric-caption">${escapeHtml(item.caption)}</p>` : ''}
        </article>
      `).join('')}
    </section>
  `;
}

function renderEmptyState(title, description, actionHtml = '') {
  return `
    <div class="empty-state">
      <div class="empty-state-mark" aria-hidden="true"></div>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(description)}</p>
      ${actionHtml}
    </div>
  `;
}
