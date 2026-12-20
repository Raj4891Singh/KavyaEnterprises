import React, { useState } from 'react';
import { ArrowRightLeft, Download, MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl } from '../../lib/brandTruth';
import { formatUserFriendlyError } from '../../lib/firebase';
import {
  adminConvertEnquiryToOrder,
  adminUpdateCustomerAccount,
  adminUpdateEnquiry,
  adminUpdateOrder,
} from '../../lib/firestoreService';
import { formatINR } from '../../lib/pricing';
import {
  Enquiry,
  EnquiryStatus,
  OrderStatus,
  Product,
  UserProfile,
  WholesaleOrder,
} from '../../types';

const ENQUIRY_STATUSES: EnquiryStatus[] = [
  'New',
  'Contacted',
  'Quotation Sent',
  'Negotiation',
  'Converted',
  'Closed',
];

const ORDER_STATUSES: OrderStatus[] = [
  'New Request',
  'Pending Confirmation',
  'Quotation Sent',
  'Confirmed',
  'Processing',
  'Dispatched',
  'Delivered',
  'Cancelled',
];

export function AdminEnquiriesPanel({
  enquiries,
  whatsappNumber,
  onReload,
  onToast,
}: {
  enquiries: Enquiry[];
  whatsappNumber: string;
  onReload: () => Promise<void>;
  onToast: (m: string) => void;
}) {
  const [selected, setSelected] = useState<Enquiry | null>(null);
  const [status, setStatus] = useState<EnquiryStatus>('New');
  const [quotedTotal, setQuotedTotal] = useState(0);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const openDetail = (enq: Enquiry) => {
    setSelected(enq);
    setStatus(enq.status);
    setQuotedTotal(enq.quotedTotal || 0);
    setNotes(enq.internalNotes || '');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#EAEAEA] rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F5F5F5] border-b border-[#EAEAEA] text-[#777777]">
            <tr>
              <th className="p-3">Enquiry ID</th>
              <th className="p-3">Customer / Business</th>
              <th className="p-3">Mobile</th>
              <th className="p-3">City</th>
              <th className="p-3">Items / Category</th>
              <th className="p-3">Qty</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAEAEA]">
            {enquiries.map((e) => (
              <tr key={e.id} className="hover:bg-[#FAFAFA]">
                <td className="p-3 font-mono font-bold text-[#171717]">{e.enquiryNumber}</td>
                <td className="p-3">
                  <div className="font-semibold text-[#171717]">{e.fullName}</div>
                  <div className="text-[#777777]">{e.businessName}</div>
                </td>
                <td className="p-3 font-mono">{e.mobileNumber}</td>
                <td className="p-3">{e.city || '—'}</td>
                <td className="p-3">
                  {e.items?.length > 0 ? `${e.items.length} SKU(s)` : e.category}
                </td>
                <td className="p-3">{e.approximateQuantity || '—'}</td>
                <td className="p-3 font-semibold">{e.status}</td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    onClick={() => openDetail(e)}
                    className="px-3 py-1.5 rounded-lg bg-[#171717] text-white font-semibold cursor-pointer"
                  >
                    Manage
                  </button>
                </td>
              </tr>
            ))}
            {enquiries.length === 0 && (
              <tr>
                <td colSpan={8} className="p-8 text-center text-[#777777]">
                  No wholesale enquiries received yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#171717]">
                  Enquiry {selected.enquiryNumber}
                </h3>
                <p className="text-[#777777]">
                  {selected.fullName} · {selected.businessName} · {selected.mobileNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="font-semibold text-[#777777] cursor-pointer"
              >
                Close
              </button>
            </div>

            {selected.items && selected.items.length > 0 && (
              <div className="border border-[#EAEAEA] rounded-xl divide-y divide-[#EAEAEA]">
                {selected.items.map((it, idx) => (
                  <div key={idx} className="p-3 flex justify-between items-center">
                    <div>
                      <div className="font-semibold text-[#171717]">{it.productName}</div>
                      <div className="text-[#777777] font-mono">
                        SKU: {it.sku} {it.selectedColor ? `· ${it.selectedColor}` : ''}
                      </div>
                    </div>
                    <div className="font-bold tabular-nums">{it.quantity} pcs</div>
                  </div>
                ))}
              </div>
            )}

            {selected.message && (
              <div className="p-3 rounded-xl bg-[#F5F5F5] border border-[#EAEAEA]">
                <strong>Message:</strong> {selected.message}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Enquiry Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as EnquiryStatus)}
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] bg-white"
                >
                  {ENQUIRY_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Quoted Total (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={quotedTotal}
                  onChange={(e) => setQuotedTotal(Number(e.target.value) || 0)}
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Internal Notes</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#EAEAEA]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex flex-wrap gap-2">
                <a
                  href={buildWhatsAppUrl(
                    `Hello ${selected.fullName}, regarding your wholesale enquiry ${selected.enquiryNumber} with Kavya Enterprises...`,
                    selected.mobileNumber || whatsappNumber,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#EAEAEA] font-semibold"
                >
                  <MessageCircle className="w-4 h-4 text-[#C81020]" />
                  WhatsApp Customer
                </a>
                {!selected.convertedOrderId && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await adminConvertEnquiryToOrder(selected);
                        setSelected(null);
                        await onReload();
                        onToast('Enquiry converted to wholesale order.');
                      } catch (err) {
                        onToast(formatUserFriendlyError(err, 'Unable to convert enquiry to order.'));
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#171717] text-white font-semibold cursor-pointer"
                  >
                    <ArrowRightLeft className="w-4 h-4" />
                    Convert to Order
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await adminUpdateEnquiry(
                      selected.id,
                      {
                        status,
                        quotedTotal,
                        internalNotes: notes,
                      },
                      selected.userId,
                      selected.enquiryNumber,
                    );
                    setSelected(null);
                    await onReload();
                    onToast('Enquiry updated.');
                  } catch (err) {
                    onToast(formatUserFriendlyError(err, 'Unable to update enquiry.'));
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-[#C81020] text-white font-semibold cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminOrdersPanel({
  orders,
  products,
  onReload,
  onToast,
}: {
  orders: WholesaleOrder[];
  products: Product[];
  onReload: () => Promise<void>;
  onToast: (m: string) => void;
}) {
  const [selected, setSelected] = useState<WholesaleOrder | null>(null);
  const [status, setStatus] = useState<OrderStatus>('New Request');
  const [confirmedTotal, setConfirmedTotal] = useState(0);
  const [trackingNumber, setTrackingNumber] = useState('');
  const [courierName, setCourierName] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const exportOrdersCsv = () => {
    const headers = [
      'orderNumber',
      'customerName',
      'businessName',
      'mobileNumber',
      'city',
      'status',
      'estimatedTotal',
      'confirmedTotal',
      'trackingNumber',
    ];
    const rows = orders.map((o) =>
      headers
        .map((h) => `"${String((o as unknown as Record<string, unknown>)[h] ?? '').replace(/"/g, '""')}"`)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kavya-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="font-display text-lg font-bold text-[#171717]">Wholesale Orders</h2>
        <button
          type="button"
          onClick={exportOrdersCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#EAEAEA] bg-white text-xs font-semibold cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export Orders CSV
        </button>
      </div>

      <div className="bg-white border border-[#EAEAEA] rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F5F5F5] border-b border-[#EAEAEA] text-[#777777]">
            <tr>
              <th className="p-3">Order #</th>
              <th className="p-3">Customer / Business</th>
              <th className="p-3">Items</th>
              <th className="p-3 text-right">Estimated</th>
              <th className="p-3 text-right">Confirmed</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAEAEA]">
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="p-3 font-mono font-bold text-[#171717]">{o.orderNumber}</td>
                <td className="p-3">
                  <div className="font-semibold">{o.customerName}</div>
                  <div className="text-[#777777]">{o.businessName}</div>
                </td>
                <td className="p-3">{o.items.length} SKU(s)</td>
                <td className="p-3 text-right tabular-nums">{formatINR(o.estimatedTotal)}</td>
                <td className="p-3 text-right font-bold tabular-nums">
                  {o.confirmedTotal > 0 ? formatINR(o.confirmedTotal) : '—'}
                </td>
                <td className="p-3 font-semibold">{o.status}</td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(o);
                      setStatus(o.status);
                      setConfirmedTotal(o.confirmedTotal || o.estimatedTotal || 0);
                      setTrackingNumber(o.trackingNumber || '');
                      setCourierName(o.courierName || '');
                      setInternalNotes(o.internalNotes || '');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#171717] text-white font-semibold cursor-pointer"
                  >
                    Open
                  </button>
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-[#777777]">
                  No wholesale orders yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-[#EAEAEA] pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#171717]">
                  Order {selected.orderNumber}
                </h3>
                <p className="text-[#777777]">
                  {selected.customerName} · {selected.mobileNumber} · {selected.city}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="font-semibold text-[#777777] cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="border border-[#EAEAEA] rounded-xl divide-y divide-[#EAEAEA]">
              {selected.items.map((it, idx) => (
                <div key={idx} className="p-3 flex justify-between">
                  <div>
                    <div className="font-semibold">{it.productName}</div>
                    <div className="text-[#777777] font-mono">SKU: {it.sku}</div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div>{it.quantity} pcs</div>
                    <div className="font-bold">{formatINR(it.lineTotal)}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Order Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as OrderStatus)}
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] bg-white"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Confirmed Total (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={confirmedTotal}
                  onChange={(e) => setConfirmedTotal(Number(e.target.value) || 0)}
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Courier / Transport</label>
                <input
                  type="text"
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Tracking / LR Number</label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Internal Notes</label>
              <textarea
                rows={2}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#EAEAEA]"
              />
            </div>

            <div className="flex justify-between items-center pt-2">
              <a
                href={buildWhatsAppUrl(
                  `Hello ${selected.customerName}, update on your Kavya Enterprises order ${selected.orderNumber}: Status is ${status}.`,
                  selected.mobileNumber,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#EAEAEA] font-semibold"
              >
                <MessageCircle className="w-4 h-4 text-[#C81020]" />
                WhatsApp Customer
              </a>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await adminUpdateOrder(
                      selected,
                      {
                        status,
                        confirmedTotal,
                        trackingNumber,
                        courierName,
                        internalNotes,
                      },
                      products,
                    );
                    setSelected(null);
                    await onReload();
                    onToast('Order updated.');
                  } catch (err) {
                    onToast(formatUserFriendlyError(err, 'Unable to update order.'));
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-[#C81020] text-white font-semibold cursor-pointer"
              >
                {busy ? 'Saving...' : 'Save Order Update'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminCustomersPanel({
  users,
  orders,
  enquiries,
  wholesaleOnly,
  onReload,
  onToast,
}: {
  users: UserProfile[];
  orders: WholesaleOrder[];
  enquiries: Enquiry[];
  wholesaleOnly: boolean;
  onReload: () => Promise<void>;
  onToast: (m: string) => void;
}) {
  const list = wholesaleOnly
    ? users.filter((u) => u.wholesaleStatus !== 'none' || u.role === 'wholesale')
    : users;

  return (
    <div className="bg-white border border-[#EAEAEA] rounded-2xl overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-[#F5F5F5] border-b border-[#EAEAEA] text-[#777777]">
          <tr>
            <th className="p-3">Customer</th>
            <th className="p-3">Business / City</th>
            <th className="p-3">Phone</th>
            <th className="p-3">Activity</th>
            <th className="p-3">Wholesale Status</th>
            <th className="p-3">Group</th>
            <th className="p-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EAEAEA]">
          {list.map((u) => {
            const ordCount = orders.filter((o) => o.userId === u.uid).length;
            const enqCount = enquiries.filter((e) => e.userId === u.uid).length;
            return (
              <tr key={u.uid}>
                <td className="p-3">
                  <div className="font-semibold text-[#171717]">{u.displayName}</div>
                  <div className="text-[#777777]">{u.email}</div>
                </td>
                <td className="p-3">
                  <div>{u.businessName || '—'}</div>
                  <div className="text-[#777777]">{u.city || '—'}</div>
                </td>
                <td className="p-3 font-mono">{u.phone || '—'}</td>
                <td className="p-3 tabular-nums">
                  {ordCount} Orders · {enqCount} Enquiries
                </td>
                <td className="p-3 capitalize font-semibold">{u.wholesaleStatus}</td>
                <td className="p-3">
                  <select
                    value={u.customerGroup || 'standard'}
                    onChange={async (e) => {
                      try {
                        await adminUpdateCustomerAccount(u.uid, {
                          role: u.role,
                          wholesaleStatus: u.wholesaleStatus,
                          accountStatus: u.accountStatus,
                          customerGroup: e.target.value,
                        });
                        await onReload();
                        onToast('Customer group updated.');
                      } catch (err) {
                        onToast(formatUserFriendlyError(err, 'Unable to update customer group.'));
                      }
                    }}
                    className="h-8 px-2 rounded-lg border border-[#EAEAEA] bg-white"
                  >
                    <option value="standard">Standard</option>
                    <option value="vip">VIP Trade</option>
                  </select>
                </td>
                <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                  {u.wholesaleStatus !== 'approved' && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await adminUpdateCustomerAccount(u.uid, {
                            role: 'wholesale',
                            wholesaleStatus: 'approved',
                            accountStatus: 'active',
                            customerGroup: u.customerGroup || 'standard',
                          });
                          await onReload();
                          onToast(`${u.displayName} approved for wholesale pricing.`);
                        } catch (err) {
                          onToast(formatUserFriendlyError(err, 'Unable to approve wholesale account.'));
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                    >
                      Approve
                    </button>
                  )}
                  {u.wholesaleStatus === 'pending' && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await adminUpdateCustomerAccount(u.uid, {
                            role: 'customer',
                            wholesaleStatus: 'rejected',
                            accountStatus: u.accountStatus,
                            customerGroup: u.customerGroup || 'standard',
                          });
                          await onReload();
                          onToast('Wholesale application rejected.');
                        } catch (err) {
                          onToast(formatUserFriendlyError(err, 'Unable to reject application.'));
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-red-50 text-[#C81020] font-semibold cursor-pointer"
                    >
                      Reject
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      const next = u.accountStatus === 'active' ? 'suspended' : 'active';
                      try {
                        await adminUpdateCustomerAccount(u.uid, {
                          role: u.role,
                          wholesaleStatus: u.wholesaleStatus,
                          accountStatus: next,
                          customerGroup: u.customerGroup || 'standard',
                        });
                        await onReload();
                        onToast(`Account marked ${next}.`);
                      } catch (err) {
                        onToast(formatUserFriendlyError(err, 'Unable to update account status.'));
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-[#EAEAEA] font-semibold cursor-pointer"
                  >
                    {u.accountStatus === 'active' ? 'Suspend' : 'Activate'}
                  </button>
                </td>
              </tr>
            );
          })}
          {list.length === 0 && (
            <tr>
              <td colSpan={7} className="p-8 text-center text-[#777777]">
                No customer records found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
