document.getElementById('loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();

  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;
  const errorEl = document.getElementById('errorMsg');
  const submitBtn = document.getElementById('loginSubmitBtn');

  errorEl.textContent = '';
  submitBtn.disabled = true;
  submitBtn.textContent = 'جارٍ التحقق...';

  try {
    const res = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });

    if (res.success && res.data) {
      setToken(res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      window.location.href = '/index.html';
      return;
    }

    errorEl.textContent = res.message || 'فشل تسجيل الدخول';
  } catch (err) {
    errorEl.textContent = err.message || 'حدث خطأ أثناء الاتصال بالخادم';
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'دخول';
  }
});
