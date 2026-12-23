import { useState } from 'react';
import { THEME_COLORS } from '../../theme/designTokens';
import { ChevronLeft, ChevronRight, Printer } from 'lucide-react';
import type { AdminModulePermissionKey, AdminPanelRole, RolePermissionMatrixRecord } from '../../types';
import { Icon } from '../ui';

export type FullAdminSection =
  | 'overview'
  | 'events'
  | 'private_events'
  | 'reported_listings'
  | 'categories'
  | 'activity'
  | 'users'
  | 'organizers'
  | 'preachers'
  | 'locations'
  // Revenue & Payments (Tri-Ledger Finance)
  | 'financial_overview'
  | 'event_revenue'
  | 'promotion_revenue'
  | 'donation_collections'
  | 'payments'
  | 'refunds'
  | 'invoices'
  | 'pricing'
  | 'reports'
  // Business Promotion Management
  | 'business_dashboard'
  | 'business_directory'
  | 'business_listings'
  | 'active_promotions'
  | 'promotion_packages'
  | 'promotion_pricing'
  | 'promotion_payments'
  // Support the Community (Donations)
  | 'donation_dashboard'
  | 'donation_records'
  | 'donor_management'
  | 'donation_campaigns'
  | 'donation_receipts'
  | 'donation_reports'
  // Platform & Operations
  | 'notifications'
  | 'cms'
  | 'admins'
  | 'settings'
  | 'logs'
  | 'inteqal'
  | 'hijriCalendar';

export function formatCurrencyAmount(amount: number, currency: string = 'INR'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  switch (currency) {
    case 'USD':
      return `$${safe.toLocaleString('en-US')}`;
    case 'GBP':
      return `£${safe.toLocaleString('en-GB')}`;
    case 'CAD':
      return `CA$${safe.toLocaleString('en-CA')}`;
    case 'IQD':
      return `${safe.toLocaleString('en-US')} IQD`;
    default:
      return `₹${safe.toLocaleString('en-IN')}`;
  }
}

export function formatAdminTimestamp(value: unknown, fallback = '—'): string {
  if (!value) return fallback;
  let d: Date | null = null;
  if (value instanceof Date) {
    d = value;
  } else if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) d = parsed;
  } else if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    d = (value as { toDate: () => Date }).toDate();
  } else if (
    typeof value === 'object' &&
    value !== null &&
    'seconds' in value &&
    typeof (value as { seconds: number }).seconds === 'number'
  ) {
    d = new Date((value as { seconds: number }).seconds * 1000);
  }
  if (!d || Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function canRoleAccessModule(
  role: AdminPanelRole,
  module: AdminModulePermissionKey,
  matrix: RolePermissionMatrixRecord[],
  action: 'view' | 'create' | 'edit' | 'delete' = 'view'
): boolean {
  const roleRec = matrix.find((r) => r.id === role);
  if (!roleRec) return role !== 'organizer';
  if (
    !roleRec.canAccessFinancials &&
    (module === 'payments' || module === 'pricing' || module === 'reports' || module === 'donations')
  ) {
    return false;
  }
  return Boolean(roleRec.permissions?.[module]?.[action] ?? (role !== 'organizer'));
}

export function StatusIndicator({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'emerald' | 'gold' | 'red' | 'slate' | 'neutral';
}) {
  const dotClass =
    tone === 'emerald'
      ? 'bg-primary'
      : tone === 'gold'
      ? 'bg-accent'
      : tone === 'red'
      ? 'bg-red-600'
      : 'bg-mourning-subtle';
  const textClass =
    tone === 'emerald'
      ? 'text-primary'
      : tone === 'gold'
      ? 'text-accent-ink'
      : tone === 'red'
      ? 'text-red-700'
      : 'text-text-secondary';

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${textClass}`}>
      <span className={`w-2 h-2 rounded-full ${dotClass}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function AdminPaginationBar({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalItems === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border bg-bg/70 text-xs text-text-secondary">
      <span className="tabular-nums">
        Showing <strong className="text-text-primary">{start}–{end}</strong> of{' '}
        <strong className="text-text-primary">{totalItems}</strong> records
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="h-8 px-2.5 rounded-lg border border-border bg-white text-text-primary hover:bg-bg disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
        >
          <Icon icon={ChevronLeft} size="sm" />
          <span>Prev</span>
        </button>
        <span className="px-2.5 font-semibold text-text-primary tabular-nums">
          {page} / {Math.max(1, totalPages)}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="h-8 px-2.5 rounded-lg border border-border bg-white text-text-primary hover:bg-bg disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
        >
          <span>Next</span>
          <Icon icon={ChevronRight} size="sm" />
        </button>
      </div>
    </div>
  );
}

export function printReportDocument(title: string, subtitle: string, headers: string[], rows: Array<Array<string | number>>) {
  if (typeof document === 'undefined') return;
  const headerHtml = headers
    .map(
      (h) =>
        `<th style="text-align:left;padding:8px 10px;border-bottom:2px solid #075C43;font-size:12px;">${String(h)
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')}</th>`
    )
    .join('');
  const bodyHtml = rows
    .map(
      (r) =>
        `<tr>${r
          .map(
            (cell) =>
              `<td style="padding:7px 10px;border-bottom:1px solid #e5dfcf;font-size:12px;color:#252525;">${String(cell)
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')}</td>`
          )
          .join('')}</tr>`
    )
    .join('');

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(`<!doctype html><html><head><title>${title.replace(/</g, '&lt;')}</title></head><body style="font-family:system-ui,-apple-system,sans-serif;padding:28px;color:#252525;">
    <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #C5A04A;padding-bottom:12px;margin-bottom:18px;">
      <div>
        <div style="font-size:11px;font-weight:700;color:#075C43;letter-spacing:0.08em;text-transform:uppercase;">Shia Updates Worldwide Admin</div>
        <h1 style="margin:4px 0 0;font-size:20px;color:#252525;">${title.replace(/</g, '&lt;')}</h1>
        <p style="margin:4px 0 0;font-size:12px;color:#5b666b;">${subtitle.replace(/</g, '&lt;')}</p>
      </div>
      <div style="font-size:11px;color:#5b666b;">Generated ${new Date().toLocaleString()}</div>
    </div>
    <table style="width:100%;border-collapse:collapse;"><thead><tr>${headerHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>
  </body></html>`);
  doc.close();
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 1200);
  }, 200);
}

export function printStructuredInvoiceOrReceipt(input: {
  documentKind: 'TAX INVOICE' | 'DONATION RECEIPT';
  documentNumber: string;
  dateLabel: string;
  streamBadge: string;
  billedToName: string;
  billedToSub?: string;
  locationLabel?: string;
  lineItems: Array<{ description: string; detail: string; amountLabel: string }>;
  totalLabel: string;
  paymentMeta: string;
  statusLabel: string;
  footerNote?: string;
}) {
  if (typeof document === 'undefined') return;
  const esc = (v: string) =>
    String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const rowsHtml = input.lineItems
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #E5DFCF;">
          <div style="font-weight:600;color:#252525;font-size:13px;">${esc(item.description)}</div>
          <div style="color:#5B666B;font-size:11px;margin-top:2px;">${esc(item.detail)}</div>
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #E5DFCF;text-align:right;font-weight:700;color:#075C43;font-size:13px;">
          ${esc(item.amountLabel)}
        </td>
      </tr>`
    )
    .join('');

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(`<!doctype html><html><head><title>${esc(input.documentNumber)}</title></head>
  <body style="font-family:system-ui,-apple-system,sans-serif;padding:34px;color:#252525;max-width:740px;margin:0 auto;">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #075C43;padding-bottom:16px;margin-bottom:20px;">
      <div>
        <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;color:#C5A04A;text-transform:uppercase;">Shia Updates Worldwide</div>
        <h1 style="margin:4px 0 0;font-size:22px;color:#075C43;">${esc(input.documentKind)}</h1>
        <div style="margin-top:4px;font-size:12px;color:#5B666B;">${esc(input.streamBadge)}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:15px;font-weight:700;color:#252525;">${esc(input.documentNumber)}</div>
        <div style="font-size:12px;color:#5B666B;margin-top:3px;">Date: ${esc(input.dateLabel)}</div>
        <div style="font-size:11px;font-weight:700;color:#075C43;margin-top:4px;">Status: ${esc(input.statusLabel)}</div>
      </div>
    </div>
    <div style="background:#FAF8F1;border:1px solid #E5DFCF;border-radius:10px;padding:14px 16px;margin-bottom:20px;display:flex;justify-content:space-between;gap:16px;">
      <div>
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#5B666B;letter-spacing:0.06em;">Issued To</div>
        <div style="font-size:14px;font-weight:700;color:#252525;margin-top:2px;">${esc(input.billedToName)}</div>
        ${input.billedToSub ? `<div style="font-size:12px;color:#5B666B;">${esc(input.billedToSub)}</div>` : ''}
        ${input.locationLabel ? `<div style="font-size:12px;color:#5B666B;">${esc(input.locationLabel)}</div>` : ''}
      </div>
      <div style="text-align:right;">
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#5B666B;letter-spacing:0.06em;">Payment Details</div>
        <div style="font-size:12px;color:#252525;margin-top:2px;">${esc(input.paymentMeta)}</div>
      </div>
    </div>
    <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
      <thead>
        <tr style="background:#FAF8F1;">
          <th style="text-align:left;padding:9px 12px;border-bottom:2px solid #C5A04A;font-size:11px;text-transform:uppercase;color:#5B666B;">Description</th>
          <th style="text-align:right;padding:9px 12px;border-bottom:2px solid #C5A04A;font-size:11px;text-transform:uppercase;color:#5B666B;">Amount</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div style="display:flex;justify-content:flex-end;margin-bottom:24px;">
      <div style="min-width:220px;background:#053B2B;color:#FAF8F1;padding:12px 16px;border-radius:10px;display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:12px;font-weight:600;">Total Settled</span>
        <span style="font-size:18px;font-weight:700;color:#F3D88B;">${esc(input.totalLabel)}</span>
      </div>
    </div>
    <div style="border-top:1px solid #E5DFCF;padding-top:12px;font-size:11px;color:#5B666B;">
      ${esc(input.footerNote || 'This is a computer-generated official record from Shia Updates Financial Ledger.')}
    </div>
  </body></html>`);
  doc.close();
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 1200);
  }, 200);
}

export function PrintPdfButton({
  label = 'Print / PDF',
  onClick,
}: {
  label?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-9 px-3 rounded-lg border border-border bg-white hover:bg-bg text-xs font-semibold text-text-primary inline-flex items-center gap-1.5 cursor-pointer transition-colors"
    >
      <Icon icon={Printer} size="sm" className="text-primary" />
      <span>{label}</span>
    </button>
  );
}

export function InteractiveTrendSvg({
  data,
  primaryColor = THEME_COLORS.emerald,
  secondaryColor = THEME_COLORS.gold,
  valuePrefix = '',
}: {
  data: Array<{ label: string; value: number; secondary?: number }>;
  primaryColor?: string;
  secondaryColor?: string;
  valuePrefix?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const width = 560;
  const height = 180;
  const padX = 28;
  const padY = 20;
  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.value, d.secondary || 0)));

  const points = data.map((d, i) => {
    const x =
      data.length === 1
        ? width / 2
        : padX + (i * (width - padX * 2)) / Math.max(1, data.length - 1);
    const y = height - padY - (d.value / maxVal) * (height - padY * 2);
    const y2 =
      typeof d.secondary === 'number'
        ? height - padY - (d.secondary / maxVal) * (height - padY * 2)
        : null;
    return { x, y, y2, ...d };
  });

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${height - padY} L ${points[0].x} ${height - padY} Z`
      : '';

  const secPoints = points.filter((p) => p.y2 !== null);
  const secPath =
    secPoints.length > 1
      ? secPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y2}`).join(' ')
      : '';

  const active = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible">
        {[0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = height - padY - ratio * (height - padY * 2);
          return (
            <line
              key={ratio}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke={THEME_COLORS.mourningLine}
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          );
        })}
        {areaPath && (
          <path d={areaPath} fill={primaryColor} fillOpacity="0.09" />
        )}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke={primaryColor}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {secPath && (
          <path
            d={secPath}
            fill="none"
            stroke={secondaryColor}
            strokeWidth="2"
            strokeDasharray="5 3"
            strokeLinecap="round"
          />
        )}
        {points.map((p, i) => (
          <g key={p.label}>
            <circle
              cx={p.x}
              cy={p.y}
              r={hoverIdx === i ? 5.5 : 3.5}
              fill={hoverIdx === i ? secondaryColor : primaryColor}
              stroke={THEME_COLORS.mourningSurface}
              strokeWidth="1.5"
            />
            <rect
              x={p.x - 18}
              y={0}
              width={36}
              height={height}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            />
            <text
              x={p.x}
              y={height - 4}
              textAnchor="middle"
              fontSize="12"
              fill={THEME_COLORS.charcoalMuted}
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>
      {active && (
        <div className="absolute top-1 right-2 px-2.5 py-1.5 rounded-lg bg-text-primary text-white text-xs shadow-md pointer-events-none tabular-nums">
          <div className="font-semibold">{active.label}</div>
          <div>
            Primary: {valuePrefix}
            {active.value.toLocaleString()}
          </div>
          {typeof active.secondary === 'number' && (
            <div className="text-accent-light">
              Secondary: {valuePrefix}
              {active.secondary.toLocaleString()}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function HorizontalDistributionBars({
  items,
  accentHex = THEME_COLORS.emerald,
  valueSuffix = '',
}: {
  items: Array<{ label: string; value: number; subLabel?: string; color?: string }>;
  accentHex?: string;
  valueSuffix?: string;
}) {
  const maxVal = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-medium text-text-primary truncate">{item.label}</span>
              <span className="text-text-secondary font-semibold tabular-nums shrink-0">
                {item.value.toLocaleString()}
                {valueSuffix}
                {item.subLabel ? ` · ${item.subLabel}` : ''}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: item.color || accentHex }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
