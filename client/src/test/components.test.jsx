import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RiskGauge from '../components/ui/RiskGauge.jsx';
import StageList from '../components/graph/StageList.jsx';
import Coverage from '../components/findings/Coverage.jsx';
import { deriveStages } from '../components/graph/graphUtils.js';

describe('RiskGauge', () => {
  it('describes the indicator score and never calls a low score safe', () => {
    render(<RiskGauge score={4} level="low" confidence="limited" />);
    const fig = screen.getByRole('img');
    expect(fig).toHaveAttribute('aria-label', expect.stringContaining('Indicator score 4 out of 100'));
    expect(document.body.textContent.toLowerCase()).not.toMatch(/\bsafe\b/);
    expect(screen.getByText('Few indicators')).toBeInTheDocument();
  });
  it('shows the score for a high-risk result', () => {
    render(<RiskGauge score={82} level="critical" />);
    expect(screen.getByText('82')).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', expect.stringContaining('Critical'));
  });
});

describe('StageList (reduced-motion alternative)', () => {
  const stages = deriveStages({ result: { stages: [{ id: 'submitted', status: 'completed', summary: 'ok' }, { id: 'structure', status: 'warning', summary: 'bad' }] } });
  it('selects stages with click and keyboard, exposing state to assistive tech', async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<StageList stages={stages} selectedId="structure" onSelect={onSelect} />);
    const btn = screen.getByRole('button', { name: /URL structure: Warning/ });
    expect(btn).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: /Submitted URL: Completed/ }));
    expect(onSelect).toHaveBeenCalledWith('submitted');
    btn.focus();
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenLastCalledWith('structure');
    await user.keyboard(' ');
    expect(onSelect).toHaveBeenCalledTimes(3);
  });
  it('labels never-run stages as waiting or not run', () => {
    render(<StageList stages={deriveStages({})} selectedId={null} onSelect={() => {}} />);
    expect(screen.getAllByText('Waiting').length).toBe(6);
    expect(screen.queryByText('Completed')).toBeNull();
  });
});

describe('Coverage', () => {
  it('lists unrun checks with reasons', () => {
    render(<Coverage confidence="limited" coverage={{ ran: [{ id: 'a', label: 'URL structure analysis' }], notRun: [{ id: 'b', label: 'VirusTotal', reason: 'No API key configured' }] }} caveat="Not a guarantee" />);
    expect(screen.getByText('URL structure analysis')).toBeInTheDocument();
    expect(screen.getByText('VirusTotal')).toBeInTheDocument();
    expect(screen.getByText('No API key configured')).toBeInTheDocument();
    expect(screen.getByText('Not a guarantee')).toBeInTheDocument();
  });
});
