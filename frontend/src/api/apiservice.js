const API_BASE = import.meta.env.VITE_API_BASE || '/api';

export function getToken() {
  return localStorage.getItem('civildesk_token') || '';
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('civildesk_token', token);
  } else {
    localStorage.removeItem('civildesk_token');
  }
}

export async function request(path, { method = 'GET', body, params } = {}) {
  let url = `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
  if (params && Object.keys(params).length > 0) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        qs.append(k, String(v));
      }
    });
    const str = qs.toString();
    if (str) url += `?${str}`;
  }

  const headers = {
    Accept: 'application/json',
  };
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const json = await res.json().catch(() => ({
    success: false,
    message: `HTTP ${res.status}`,
  }));

  if (!res.ok || json.success === false) {
    const err = new Error(json.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.payload = json;
    throw err;
  }

  return json;
}

export function crud(basePath) {
  return {
    list: (params) => request(basePath, { params }),
    get: (id) => request(`${basePath}/${id}`),
    create: (data) => request(basePath, { method: 'POST', body: data }),
    update: (id, data) => request(`${basePath}/${id}`, { method: 'PATCH', body: data }),
    remove: (id) => request(`${basePath}/${id}`, { method: 'DELETE' }),
  };
}

export function nestedCrud(parentBase, childSegment) {
  return {
    list: (parentId, params) => request(`${parentBase}/${parentId}/${childSegment}`, { params }),
    create: (parentId, data) => request(`${parentBase}/${parentId}/${childSegment}`, { method: 'POST', body: data }),
    update: (parentId, childId, data) =>
      request(`${parentBase}/${parentId}/${childSegment}/${childId}`, { method: 'PATCH', body: data }),
    remove: (parentId, childId) =>
      request(`${parentBase}/${parentId}/${childSegment}/${childId}`, { method: 'DELETE' }),
  };
}

export function action(path, method = 'POST') {
  return (body, params) => request(path, { method, body, params });
}

export const authApi = {
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials }),
  me: () => request('/auth/me'),
  changePassword: (data) => request('/auth/change-password', { method: 'POST', body: data }),
  health: () => request('/health'),
};

export const usersApi = {
  ...crud('/users'),
  masters: () => request('/users/masters'),
  toggleStatus: (id) => request(`/users/${id}/toggle-status`, { method: 'POST' }),
  resetPassword: (id, newPassword) =>
    request(`/users/${id}/reset-password`, { method: 'POST', body: { new_password: newPassword } }),
};

export const settingsApi = {
  getEmail: () => request('/settings/email'),
  saveEmail: (data) => request('/settings/email', { method: 'POST', body: data }),
  testEmail: (testEmail) => request('/settings/email/test', { method: 'POST', body: { test_email: testEmail } }),
};

export const rolesApi = {
  list: () => request('/roles'),
  create: (data) => request('/roles', { method: 'POST', body: data }),
  saveMatrix: (roles) => request('/roles/matrix', { method: 'PUT', body: { roles } }),
  remove: (code) => request(`/roles/${code}`, { method: 'DELETE' }),
};

export const clientsApi = {
  ...crud('/clients'),
  toggleStatus: (id) => request(`/clients/${id}/toggle-status`, { method: 'POST' }),
};

export const workOrdersApi = {
  ...crud('/work-orders'),
  masters: () => request('/work-orders/masters'),
  certify: (id, data) => request(`/work-orders/${id}/certify`, { method: 'POST', body: data }),
};

export const maistrySlipsApi = {
  list: () => request('/maistry-slips'),
  aggregate: (params) => request('/maistry-slips/aggregate', { params }),
  save: (data) => request('/maistry-slips', { method: 'POST', body: data }),
  approve: (id) => request(`/maistry-slips/${id}/approve`, { method: 'POST' }),
  remove: (id) => request(`/maistry-slips/${id}`, { method: 'DELETE' }),
};

export const subcontractsApi = {
  masters: () => request('/subcontracts/masters'),
  contractors: {
    ...crud('/subcontracts/contractors'),
    toggleStatus: (id) => request(`/subcontracts/contractors/${id}/toggle-status`, { method: 'POST' }),
    addDocument: (id, doc) => request(`/subcontracts/contractors/${id}/documents`, { method: 'POST', body: doc }),
    verifyDocument: (id, docId) =>
      request(`/subcontracts/contractors/${id}/documents/${docId}/verify`, { method: 'POST' }),
  },
};

export const subcontractorTypesApi = {
  ...crud('/subcontracts/types'),
  templates: nestedCrud('/subcontracts/types', 'templates'),
  reorderTemplates: (typeId, orderedIds) =>
    request(`/subcontracts/types/${typeId}/templates/reorder`, { method: 'POST', body: { orderedIds } }),
};

export const sitesApi = {
  ...crud('/sites'),
  formMasters: () => request('/site-form-masters'),
  mapLocations: () => request('/site-map-locations'),
  dashboard: (id) => request(`/sites/${id}/dashboard`),
  statusHistory: (id) => request(`/sites/${id}/status-history`),
  changeStatus: (id, data) => request(`/sites/${id}/change-status`, { method: 'POST', body: data }),
  labourEntries: {
    list: (siteId) => request(`/sites/${siteId}/labour-entries`),
    save: (siteId, data) => request(`/sites/${siteId}/labour-entries`, { method: 'POST', body: data }),
    remove: (siteId, entryId) => request(`/sites/${siteId}/labour-entries/${entryId}`, { method: 'DELETE' }),
  },
};

export const projectsApi = {
  ...crud('/projects'),
  statusHistory: (id) => request(`/projects/${id}/status-history`),
  changeStatus: (id, data) => request(`/projects/${id}/change-status`, { method: 'POST', body: data }),
  teamMembers: nestedCrud('/projects', 'team-members'),
  addMilestone: (id, data) => request(`/projects/${id}/milestones`, { method: 'POST', body: data }),
};

export const reportsApi = {
  dailyProgress: (params) => request('/reports/daily-progress', { params }),
  projectCost: (params) => request('/reports/project-cost', { params }),
  labour: (params) => request('/reports/labour', { params }),
  materials: (params) => request('/reports/materials', { params }),
  subcontracts: (params) => request('/reports/subcontracts', { params }),
  expenses: (params) => request('/reports/expenses', { params }),
};
