/**
 * Client API terpusat untuk Portal HSE PT PUTERAKO INTI BUANA.
 * Jika nanti backend di-host di domain berbeda, cukup ubah API_BASE di bawah ini.
 */
window.HSEApi = (() => {
  const API_BASE = '';
  const TOKEN_KEY = 'hse_admin_token';

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || '';
  }

  function setToken(token) {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  }

  async function request(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const isFormData = options.body instanceof FormData;
    if (!isFormData && options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      body:
        !isFormData && options.body && typeof options.body !== 'string'
          ? JSON.stringify(options.body)
          : options.body,
    });

    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
      ? await response.json()
      : null;

    if (!response.ok) {
      const error = new Error(
        payload?.message || `Permintaan gagal (HTTP ${response.status})`
      );
      error.status = response.status;
      error.payload = payload;
      throw error;
    }

    return payload;
  }

  return {
    getToken,
    setToken,

    // Auth Admin
    login: (username, password) =>
      request('/api/auth/login', {
        method: 'POST',
        body: { username, password },
      }),
    me: () => request('/api/auth/me'),
    changePassword: (currentPassword, newPassword) =>
      request('/api/auth/password', {
        method: 'PUT',
        body: { currentPassword, newPassword },
      }),

    // KPI K3
    getKpi: () => request('/api/kpi'),
    updateKpi: (data) =>
      request('/api/kpi', {
        method: 'PUT',
        body: data,
      }),

    // Kegiatan HSE
    getActivities: (category = '') =>
      request(
        category && category !== 'all'
          ? `/api/activities?category=${encodeURIComponent(category)}`
          : '/api/activities'
      ),
    createActivity: (data) =>
      request('/api/activities', { method: 'POST', body: data }),
    updateActivity: (id, data) =>
      request(`/api/activities/${id}`, { method: 'PUT', body: data }),
    deleteActivity: (id) =>
      request(`/api/activities/${id}`, { method: 'DELETE' }),

    // Dokumen Induk & SOP SMK3
    getDocuments: () => request('/api/documents'),
    uploadDocument: (formData) =>
      request('/api/documents', { method: 'POST', body: formData }),
    replaceDocumentFile: (id, formData) =>
      request(`/api/documents/${id}/file`, { method: 'PUT', body: formData }),
    deleteDocument: (id) =>
      request(`/api/documents/${id}`, { method: 'DELETE' }),

    // Arsip Laporan & Upload Bukti K3
    getReports: (filters = {}) => {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value && value !== 'all') params.set(key, value);
      });
      const qs = params.toString();
      return request(qs ? `/api/reports?${qs}` : '/api/reports');
    },
    trackReport: (ticketCode) =>
      request(`/api/reports/track/${encodeURIComponent(ticketCode)}`),
    createReport: (formData) =>
      request('/api/reports', { method: 'POST', body: formData }),
    updateReport: (id, data) =>
      request(`/api/reports/${id}`, { method: 'PATCH', body: data }),
    closeReport: (id, formData) =>
      request(`/api/reports/${id}/close`, { method: 'POST', body: formData }),
    reopenReport: (id) =>
      request(`/api/reports/${id}/reopen`, { method: 'POST' }),
    deleteReport: (id) =>
      request(`/api/reports/${id}`, { method: 'DELETE' }),
    getExportCsvUrl: (filters = {}) => {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value && value !== 'all') params.set(key, value);
      });
      const qs = params.toString();
      return `${API_BASE}/api/reports/export/csv${qs ? `?${qs}` : ''}`;
    },

    // Download backup database SQLite (Admin HSE)
    downloadBackup: async () => {
      const token = getToken();
      const response = await fetch(`${API_BASE}/api/admin/backup`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) {
        const contentType = response.headers.get('content-type') || '';
        const errPayload = contentType.includes('application/json')
          ? await response.json()
          : null;
        throw new Error(errPayload?.message || 'Gagal mengunduh backup database.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Backup_HSE_PUTERAKO_${new Date().toISOString().slice(0, 10)}.db`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },

    // Live Chat HSE (Real-Time SSE + SQLite)
    getChatMessages: (roomId) =>
      request(`/api/chat/messages?roomId=${encodeURIComponent(roomId)}`),
    sendChatMessage: (payload) =>
      request('/api/chat/messages', { method: 'POST', body: payload }),
    requestChatHandoff: (payload) =>
      request('/api/chat/handoff', { method: 'POST', body: payload }),
    getChatRooms: () => request('/api/chat/admin/rooms'),
    setChatRoomMode: (roomId, mode) =>
      request(`/api/chat/admin/rooms/${encodeURIComponent(roomId)}/mode`, {
        method: 'PATCH',
        body: { mode },
      }),
    markChatRead: (roomId) =>
      request(`/api/chat/admin/rooms/${encodeURIComponent(roomId)}/read`, {
        method: 'PATCH',
      }),
    replyChatRoom: (roomId, message) =>
      request(`/api/chat/admin/rooms/${encodeURIComponent(roomId)}/reply`, {
        method: 'POST',
        body: { message },
      }),
    deleteChatRoom: (roomId) =>
      request(`/api/chat/admin/rooms/${encodeURIComponent(roomId)}`, {
        method: 'DELETE',
      }),
    getChatStreamUrl: (roomId) =>
      `${API_BASE}/api/chat/stream?roomId=${encodeURIComponent(roomId)}`,
    getAdminChatStreamUrl: () =>
      `${API_BASE}/api/chat/admin/stream?token=${encodeURIComponent(getToken())}`,

    // Permit to Work (PTW) Digital
    createPermit: (payload) =>
      request('/api/permits', { method: 'POST', body: payload }),
    trackPermit: (permitCode) =>
      request(`/api/permits/track/${encodeURIComponent(permitCode)}`),
    getPermits: (status = '') =>
      request(
        status && status !== 'all'
          ? `/api/permits?status=${encodeURIComponent(status)}`
          : '/api/permits'
      ),
    reviewPermit: (id, payload) =>
      request(`/api/permits/${id}/review`, { method: 'PATCH', body: payload }),
    deletePermit: (id) =>
      request(`/api/permits/${id}`, { method: 'DELETE' }),

    // Monitoring Sertifikat, SIO, MCU & APAR
    getCompliance: () => request('/api/compliance'),
    createCompliance: (payload) =>
      request('/api/compliance', { method: 'POST', body: payload }),
    updateCompliance: (id, payload) =>
      request(`/api/compliance/${id}`, { method: 'PUT', body: payload }),
    deleteCompliance: (id) =>
      request(`/api/compliance/${id}`, { method: 'DELETE' }),

    // Absensi Toolbox Meeting (P5M) + Tanda Tangan Digital
    submitTbm: (payload) =>
      request('/api/tbm', { method: 'POST', body: payload }),
    getTbm: (date = '') =>
      request(date ? `/api/tbm?date=${encodeURIComponent(date)}` : '/api/tbm'),
    deleteTbm: (id) => request(`/api/tbm/${id}`, { method: 'DELETE' }),

    // Manajemen Multi-User & Role (Super Admin)
    getUsers: () => request('/api/auth/users'),
    createUser: (payload) =>
      request('/api/auth/users', { method: 'POST', body: payload }),
    updateUser: (id, payload) =>
      request(`/api/auth/users/${id}`, { method: 'PUT', body: payload }),
    deleteUser: (id) => request(`/api/auth/users/${id}`, { method: 'DELETE' }),
  };
})();
