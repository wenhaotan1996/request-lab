export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type Row = { on: boolean; k: string; v: string; d: string; auto?: boolean };

export const params: Row[] = [
  { on: false, k: 'expand', v: 'customer', d: 'Embed related resources' },
  { on: false, k: 'dryRun', v: 'true', d: 'Validate without saving' },
];
export const headers: Row[] = [
  { on: true, k: 'Content-Type', v: 'application/json', d: 'Set from body type', auto: true },
  { on: true, k: 'Content-Length', v: '<calculated>', d: 'Set when sent', auto: true },
  { on: true, k: 'Host', v: '<calculated>', d: 'From URL', auto: true },
  { on: true, k: 'Accept', v: 'application/json', d: '' },
  { on: false, k: 'Idempotency-Key', v: 'ord-2026-10-19-0042', d: 'Prevents duplicate orders' },
  { on: false, k: 'X-Api-Key', v: '{{apiKey}}', d: 'From environment' },
];

export const requestBody = JSON.stringify({ title: 'Order note', body: 'Leave at front desk', userId: 1 }, null, 2);
export const responseBody = JSON.stringify({ id: 'ord_8f3k29', status: 'paid', currency: 'EUR', total: 128.4, customer: { id: 'cus_41ab', email: 'mara@northwind.example' }, items: [{ sku: 'NW-204', qty: 2, price: 42.5 }, { sku: 'NW-311', qty: 1, price: 43.4 }], shipping: null, createdAt: '2026-10-19T09:41:12Z' }, null, 2);
export const responseHeaders: [string, string][] = [
  ['content-type', 'application/json; charset=utf-8'], ['location', '/v2/orders/ord_8f3k29'], ['x-request-id', 'req_7Qm2xA9LpD3'],
  ['ratelimit-remaining', '38'], ['etag', 'W/"6b1c-4f9a02d1e8b37c5a90fe6d12ab43c7e1"'], ['cache-control', 'no-store'],
];
