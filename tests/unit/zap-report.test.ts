import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { judge, type ZapAlert, type ZapReport } from '../../scripts/checks/zap-report';

const BASE = 'https://lejliczijad.com';
const PAGES = [`${BASE}/`, `${BASE}/contact`];
const UMAMI = '<script defer src="https://cloud.umami.is/script.js" data-domains="x"></script>';
const FORM = '<form class="contact-form" method="post" action="/api/contact" novalidate>';

function report(...alerts: Partial<ZapAlert>[]): ZapReport {
  return {
    site: [
      {
        '@name': BASE,
        alerts: alerts.map((alert) => ({
          pluginid: '1',
          name: 'Alert',
          riskcode: '2',
          instances: [{ uri: `${BASE}/`, evidence: '' }],
          ...alert,
        })),
      },
    ],
  };
}

function findings(alert: Partial<ZapAlert>) {
  return judge(report(alert), PAGES, PAGES).findings;
}

const csrf = (path: string, evidence: string) =>
  findings({ pluginid: '10202', instances: [{ uri: `${BASE}${path}`, evidence }] });
const sri = (evidence: string, riskcode = '2') =>
  findings({ pluginid: '90003', riskcode, instances: [{ uri: `${BASE}/`, evidence }] });

describe('ZAP baseline verdict (P3.SEC.08)', () => {
  it('fails on Medium and High, and only notes Low and Info', () => {
    expect(findings({ riskcode: '3' })).toHaveLength(1);
    expect(findings({ riskcode: '2' })).toHaveLength(1);
    expect(findings({ riskcode: '2', instances: [] })).toHaveLength(1);
    const low = judge(report({ riskcode: '1' }, { riskcode: '0' }), PAGES, PAGES);
    expect(low.findings).toEqual([]);
    expect(low.notes).toHaveLength(2);
  });

  it('accepts the missing CSRF token only on the known JSON forms', () => {
    expect(csrf('/contact', FORM)).toEqual([]);
    expect(csrf('/about', FORM)).toHaveLength(1);
    expect(csrf('/contact', '<form method="post" action="/api/other">')).toHaveLength(1);
  });

  it('accepts missing SRI only for the Umami tracker, and never as High', () => {
    expect(sri(UMAMI)).toEqual([]);
    expect(sri('<script src="https://cdn.example/x.js"></script>')).toHaveLength(1);
    expect(
      sri('<script src="https://cloud.umami.is/script.js.evil.example/x.js"></script>'),
    ).toHaveLength(1);
    expect(sri(UMAMI, '3')).toHaveLength(1);
  });

  it('reports sitemap pages the scan did not reach', () => {
    expect(judge(report(), PAGES, PAGES).missed).toEqual([]);
    expect(judge(report(), [`${BASE}/`], PAGES).missed).toEqual([`${BASE}/contact`]);
  });
});

describe('ZAP baseline plan', () => {
  const plan = readFileSync(new URL('../../.zap/baseline.yaml', import.meta.url), 'utf8');

  // It runs against production: a submitted form would email Zijad on every run.
  it('stays passive and submits no forms', () => {
    expect(plan).toMatch(/^\s*postForm: false$/m);
    expect(plan).toMatch(/^\s*processForm: false$/m);
    expect(plan).not.toMatch(/type: activeScan/);
  });
});
