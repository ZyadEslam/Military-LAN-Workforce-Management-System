const API_BASE = window.location.origin;

function getToken() {
  return localStorage.getItem('token');
}

function setToken(token) {
  localStorage.setItem('token', token);
}

function clearAuth() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

function getHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function api(url, options = {}) {
  const config = {
    ...options,
    headers: { ...getHeaders(), ...(options.headers || {}) }
  };
  let res;
  try {
    res = await fetch(`${API_BASE}${url}`, config);
  } catch (err) {
    throw new Error('فشل الاتصال بالخادم');
  }

  let data = {};
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : {};
  } catch (_) {
    data = { message: res.status === 500 ? 'حدث خطأ في الخادم' : text || 'حدث خطأ' };
  }

  if (res.status === 401) {
    clearAuth();
    window.location.href = '/login.html';
    throw new Error(data.message || 'انتهت الجلسة');
  }

  if (!res.ok) {
    throw new Error(data.message || data.error || 'حدث خطأ');
  }

  return data;
}
