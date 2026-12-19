import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../services/api.js', () => ({
  investigationService: { url: vi.fn(), email: vi.fn(), list: vi.fn(() => Promise.resolve({ items: [], total: 0 })), get: vi.fn(), update: vi.fn() },
  dashboardService: { get: vi.fn() },
}));
import { investigationService } from '../services/api.js';
import UrlInvestigationPage from '../pages/UrlInvestigationPage.jsx';
import EmailInvestigationPage from '../pages/EmailInvestigationPage.jsx';

const stage = (id, label, status, summary) => ({ id, label, status, summary, durationMs: 3, details: id === 'domain' ? { dns: { status: 'ok', a: [], aaaa: [], ns: [], mx: [] }, registration: { status: 'unavailable', reason: 'No RDAP record' }, tls: { status: 'not_run', reason: 'Not requested' }, redirects: { status: 'not_run', reason: 'Not requested' } } : id === 'reputation' ? { providers: [{ provider: 'virusTotal', label: 'VirusTotal', status: 'not_configured', verdict: null, detail: 'No API key configured on the server, so this check did not run.' }] } : id === 'submitted' ? { input: 'x', normalizedUrl: 'https://x/' } : {} });
const URL_RESULT = {
  id: 'abc', type: 'url', target: 'https://paypal-secure-login.xyz/', reviewStatus: 'unreviewed', notes: '',
  assessment: { score: 64, level: 'high', label: 'High risk', summary: 'Multiple strong phishing indicators were found.', confidence: 'partial', caveat: 'Not a guarantee', coverage: { ran: [], notRun: [] } },
  stages: [stage('submitted', 'Submitted URL', 'completed', 'accepted'), stage('structure', 'URL structure', 'warning', '3 indicators'), stage('domain', 'Domain intelligence', 'warning', 'x'), stage('reputation', 'Threat reputation', 'unavailable', 'No reputation providers are configured, so no reputation check ran.'), stage('findings', 'Security findings', 'warning', '4'), stage('assessment', 'Final assessment', 'warning', 'High risk')],
  findings: [{ id: 'brand_in_domain', stage: 'structure', severity: 'high', points: 30, title: 'Uses the "paypal" name on an unrelated domain', explanation: 'x', evidence: { brand: 'paypal' } }],
  recommendations: [{ id: 'r1', priority: 'high', text: 'Do not open this address.' }],
};

const wrap = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);
beforeEach(() => vi.clearAllMocks());

describe('URL investigation page', () => {
  it('validates before calling the API', async () => {
    const user = userEvent.setup();
    wrap(<UrlInvestigationPage />);
    await user.type(screen.getByLabelText('Suspicious URL'), 'javascript:alert(1)');
    await user.click(screen.getByRole('button', { name: /investigate/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/only http and https/i);
    expect(investigationService.url).not.toHaveBeenCalled();
  });

  it('renders real stage results, including unavailable checks, and the evidence', async () => {
    investigationService.url.mockResolvedValue(URL_RESULT);
    const user = userEvent.setup();
    wrap(<UrlInvestigationPage />);
    await user.type(screen.getByLabelText('Suspicious URL'), 'https://paypal-secure-login.xyz/');
    await user.click(screen.getByRole('button', { name: /investigate/i }));
    await waitFor(() => expect(investigationService.url).toHaveBeenCalledWith('https://paypal-secure-login.xyz/', false));
    expect(await screen.findByRole('button', { name: /Threat reputation: Not run/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Submitted URL: Completed/ })).toBeInTheDocument();
    expect(screen.getAllByText(/High risk/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Uses the "paypal" name/).length).toBeGreaterThanOrEqual(2); // stage panel + evidence list
    // contextual panel follows selection
    await user.click(screen.getByRole('button', { name: /Threat reputation/ }));
    expect(await screen.findByText(/this check did not run/i)).toBeInTheDocument();
  });

  it('passes the live-check opt-in only when ticked', async () => {
    investigationService.url.mockResolvedValue(URL_RESULT);
    const user = userEvent.setup();
    wrap(<UrlInvestigationPage />);
    await user.type(screen.getByLabelText('Suspicious URL'), 'example.com');
    await user.click(screen.getByLabelText(/include live checks/i));
    await user.click(screen.getByRole('button', { name: /investigate/i }));
    await waitFor(() => expect(investigationService.url).toHaveBeenCalledWith('example.com', true));
  });

  it('shows API failures honestly: error alert, no completed stages', async () => {
    investigationService.url.mockRejectedValue({ message: 'Network Error' });
    const user = userEvent.setup();
    wrap(<UrlInvestigationPage />);
    await user.type(screen.getByLabelText('Suspicious URL'), 'https://example.com');
    await user.click(screen.getByRole('button', { name: /investigate/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/cannot reach the linklens api/i);
    expect(screen.queryByText('Completed')).toBeNull();
    expect(screen.getByRole('button', { name: /Submitted URL: Failed/ })).toBeInTheDocument();
  });
});

describe('Email investigation page', () => {
  it('opens a contextual explanation when a highlighted phrase is selected', async () => {
    investigationService.email.mockResolvedValue({
      id: 'e1', type: 'email', target: 'Urgent', reviewStatus: 'unreviewed', notes: '',
      assessment: { score: 40, level: 'moderate', label: 'Suspicious indicators', summary: 's', confidence: 'limited', caveat: 'c', coverage: { ran: [], notRun: [] } },
      headers: { subject: 'Urgent' }, comparison: { from: { address: 'a@x.example' }, replyTo: { address: 'b@y.example' }, returnPath: null, mismatches: ['replyTo'] },
      auth: { supplied: false, spf: null, dkim: null, dmarc: null, note: 'n' },
      body: { text: 'Please verify your account immediately.', truncated: false },
      highlights: [{ id: 'h1', start: 7, end: 25, text: 'verify your account', category: 'Credential request', severity: 'high', title: 'Asks you to confirm credentials', explanation: 'Legitimate organisations do not ask you to verify passwords.', ruleId: 'credentials' }],
      links: [], attachments: [], findings: [{ id: 'phrase_credentials', stage: 'email', severity: 'high', points: 22, title: 'Asks you to confirm credentials (1 phrase)', explanation: 'e', evidence: {} }], recommendations: [],
    });
    const user = userEvent.setup();
    wrap(<EmailInvestigationPage />);
    await user.type(screen.getByLabelText('Email source'), 'From: a@x.example\n\nPlease verify your account immediately.');
    await user.click(screen.getByRole('button', { name: /analyze email/i }));
    const mark = await screen.findByRole('button', { name: /Credential request: verify your account/ });
    await user.click(mark);
    expect(await screen.findByText(/Legitimate organisations do not ask you to verify passwords/)).toBeInTheDocument();
    expect(mark).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/differs from From/)).toBeInTheDocument();
    expect(screen.getByText(/SPF: not supplied/)).toBeInTheDocument();
  });

  it('rejects empty input without calling the API', async () => {
    const user = userEvent.setup();
    wrap(<EmailInvestigationPage />);
    await user.click(screen.getByRole('button', { name: /analyze email/i }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(investigationService.email).not.toHaveBeenCalled();
  });
});
