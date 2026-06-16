async function loadChangePassword(container) {
  container.innerHTML = `
    ${renderPageIntro({
      kicker: 'الأمان',
      title: 'تحديث كلمة مرور الإدارة',
      description: 'احرص على تغيير كلمة المرور بشكل دوري للحفاظ على سرية بيانات القوة والسجلات.',
      meta: [
        'الحد الأدنى: 6 أحرف',
        'تتم العملية داخل الشبكة المحلية'
      ]
    })}

    <section class="detail-grid">
      <div class="card">
        <div class="table-topbar">
          <div class="panel-title-group">
            <h2>تغيير كلمة المرور</h2>
            <p>أدخل كلمة المرور الحالية ثم كلمة مرور جديدة مع تأكيدها.</p>
          </div>
        </div>

        <form id="changePasswordForm">
          <div class="form-group">
            <label for="currentPassword">كلمة المرور الحالية</label>
            <input type="password" id="currentPassword" required autocomplete="current-password">
          </div>
          <div class="form-group">
            <label for="newPassword">كلمة المرور الجديدة</label>
            <input type="password" id="newPassword" required autocomplete="new-password" minlength="6">
          </div>
          <div class="form-group">
            <label for="confirmPassword">تأكيد كلمة المرور الجديدة</label>
            <input type="password" id="confirmPassword" required autocomplete="new-password" minlength="6">
          </div>
          <div class="form-actions" style="margin-top: 18px;">
            <button type="submit" class="btn btn-primary">حفظ التغيير</button>
          </div>
        </form>
      </div>

      <div class="card">
        <div class="panel-header">
          <div class="panel-title-group">
            <h2>تنبيهات أمنية</h2>
            <p>ممارسات موصى بها للحفاظ على حساب الإدارة.</p>
          </div>
        </div>
        <div class="list-stack">
          <div class="list-item">
            <div class="list-item-main">
              <strong>لا تشارك كلمة المرور</strong>
              <span>يجب أن تبقى صلاحية الإدارة في يد المسؤول المصرح له فقط.</span>
            </div>
          </div>
          <div class="list-item">
            <div class="list-item-main">
              <strong>غيّرها دورياً</strong>
              <span>التحديث الدوري يقلل مخاطر الوصول غير المصرح به داخل الشبكة.</span>
            </div>
          </div>
          <div class="list-item">
            <div class="list-item-main">
              <strong>استخدم صيغة يصعب توقعها</strong>
              <span>يفضل مزج حروف وأرقام أو صيغة داخلية غير متداولة بين المستخدمين.</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;

  document.getElementById('changePasswordForm').addEventListener('submit', async (event) => {
    event.preventDefault();

    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

    if (newPassword !== confirmPassword) {
      showToast('كلمة المرور الجديدة وتأكيدها غير متطابقين', 'error');
      return;
    }

    if (newPassword.length < 6) {
      showToast('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل', 'error');
      return;
    }

    try {
      await api('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword })
      });

      showToast('تم تحديث كلمة المرور. يرجى تسجيل الدخول مرة أخرى.', 'success');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      setTimeout(() => { window.location.href = '/login.html'; }, 1500);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}
