import { http } from './http.js';

const data = (p) => p.then((r) => r.data);
const text = { responseType: 'text', transformResponse: (r) => r };

export const authService = {
  register: (body) => data(http.post('/auth/register', body)),
  login: (body) => data(http.post('/auth/login', body)),
  me: () => data(http.get('/auth/me')),
  updateProfile: (name) => data(http.patch('/auth/me', { name })),
  changePassword: (body) => data(http.post('/auth/password', body)),
};

export const investigationService = {
  url: (url, activeChecks = false) => data(http.post('/investigations/url', { url, activeChecks })).then((d) => d.investigation),
  domain: (domain, activeChecks = false) => data(http.post('/investigations/domain', { domain, activeChecks })).then((d) => d.investigation),
  email: (raw) => data(http.post('/investigations/email', { raw })).then((d) => d.investigation),
  list: (params) => data(http.get('/investigations', { params })),
  get: (id) => data(http.get(`/investigations/${id}`)).then((d) => d.investigation),
  update: (id, patch) => data(http.patch(`/investigations/${id}`, patch)).then((d) => d.investigation),
  remove: (id) => http.delete(`/investigations/${id}`),
  removeAll: () => data(http.delete('/investigations')),
};

export const dashboardService = { get: () => data(http.get('/dashboard')) };

export const labService = {
  list: () => data(http.get('/lab/scenarios')),
  get: (id) => data(http.get(`/lab/scenarios/${id}`)).then((d) => d.scenario),
  submit: (id, body) => data(http.post(`/lab/scenarios/${id}/submit`, body)),
};

export const reportService = {
  summary: (days) => data(http.get('/reports/summary', { params: { days } })),
  summaryMarkdown: (days) => http.get('/reports/summary', { params: { days, format: 'md' }, ...text }).then((r) => r.data),
  investigationMarkdown: (id) => http.get(`/reports/investigations/${id}`, { params: { format: 'md' }, ...text }).then((r) => r.data),
  investigationJson: (id) => http.get(`/reports/investigations/${id}`, { params: { format: 'json' }, ...text }).then((r) => r.data),
};

export const systemService = { integrations: () => data(http.get('/integrations')) };
