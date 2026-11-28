import { useState, useEffect } from 'react';
import { Eye, Edit2, Search, X } from 'lucide-react';
import AdminLayout from '../layouts/AdminLayout';
import toast from 'react-hot-toast';
import axiosInstance from '../api/axiosInstance';
import '../admin.css';

const ORDER_STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

const Orders = () => {
  const [orders, setOrders]                     = useState([]);
  const [loading, setLoading]                   = useState(false);
  const [searchTerm, setSearchTerm]             = useState('');
  const [statusFilter, setStatusFilter]         = useState('');

  const [showDetailModal, setShowDetailModal]   = useState(false);
  const [selectedOrder, setSelectedOrder]       = useState(null);
  const [orderItems, setOrderItems]             = useState([]);
  const [detailLoading, setDetailLoading]       = useState(false);

  const [showStatusModal, setShowStatusModal]   = useState(false);
  const [newStatus, setNewStatus]               = useState('');
  const [isSubmitting, setIsSubmitting]         = useState(false);

  useEffect(() => { loadOrders(); }, [statusFilter]);

  const loadOrders = async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get('/orders');
      setOrders(Array.isArray(data) ? data : []);
    } catch { toast.error('Failed to load orders'); }
    finally { setLoading(false); }
  };

  const handleViewDetails = async (order) => {
    setSelectedOrder(order);
    setOrderItems([]);
    setShowDetailModal(true);
    setDetailLoading(true);
    try {
      const { data } = await axiosInstance.get(`/orders/${order.id}`);
      setOrderItems(Array.isArray(data?.items) ? data.items : []);
    } catch { toast.error('Failed to load order details'); }
    finally { setDetailLoading(false); }
  };

  const handleOpenStatusModal = (order) => {
    setSelectedOrder(order);
    setNewStatus(order.status || 'pending');
    setShowStatusModal(true);
  };

  const handleUpdateStatus = async () => {
    if (!newStatus) { toast.error('Please select a status'); return; }
    setIsSubmitting(true);
    try {
      await axiosInstance.patch(`/orders/${selectedOrder.id}/status`, { status: newStatus });
      toast.success('Order status updated');
      setShowStatusModal(false);
      await loadOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    } finally { setIsSubmitting(false); }
  };

  const filtered = orders.filter(o => {
    const matchesStatus = !statusFilter || o.status === statusFilter;
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      !term ||
      String(o.id).includes(term) ||
      (o.shipping_name || o.user_name || '').toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  });

  return (
    <AdminLayout>
      <div className="admin-page">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="admin-page-title">Orders</h1>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="admin-input admin-select"
            style={{ width: 'auto', minWidth: '11rem' }}
          >
            <option value="">All Statuses</option>
            {ORDER_STATUSES.map(s => (
              <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
        </div>

        {/* Search */}
        <div className="admin-search-wrap">
          <Search className="search-icon" />
          <input
            type="text"
            placeholder="Search by order ID or customer name…"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="admin-search-input"
          />
        </div>

        {/* Table */}
        <div className="admin-card">
          {loading ? (
            <div className="admin-spinner-wrap"><div className="admin-spinner" /></div>
          ) : filtered.length > 0 ? (
            <div className="admin-table-wrap">
              <table className="admin-data-table">
                <thead>
                  <tr>
                    {['Order #', 'Customer', 'Amount', 'Status', 'Payment', 'Date', 'Actions'].map(h => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(order => (
                    <tr key={order.id}>
                      <td>
                        <span className="font-mono font-bold text-xs" style={{ color: '#70243A' }}>
                          #{order.id}
                        </span>
                      </td>
                      <td className="primary-col">
                        {order.shipping_name || order.user_name || 'N/A'}
                      </td>
                      <td>
                        <span className="font-semibold" style={{ color: '#1E1B1A' }}>
                          ₹{parseFloat(order.total_amount || 0).toFixed(2)}
                        </span>
                      </td>
                      <td>
                        <span className={`admin-badge ${order.status || 'pending'}`}>
                          {order.status || 'pending'}
                        </span>
                      </td>
                      <td style={{ color: '#584E49' }}>
                        <span className="capitalize text-xs">
                          {order.payment_method || 'N/A'}
                        </span>
                      </td>
                      <td style={{ color: '#776C65' }}>
                        <span className="text-xs whitespace-nowrap">
                          {new Date(order.created_at).toLocaleDateString()}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1 justify-center">
                          <button
                            onClick={() => handleViewDetails(order)}
                            className="admin-action-btn view"
                            title="View details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleOpenStatusModal(order)}
                            className="admin-action-btn edit"
                            title="Update status"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-empty-state">
              <p>No orders found</p>
            </div>
          )}
        </div>
      </div>

      {/* ── Detail Modal ── */}
      {showDetailModal && selectedOrder && (
        <div className="admin-modal-backdrop">
          <div className="admin-modal" style={{ maxWidth: '42rem' }}>
            <div className="admin-modal-header">
              <h2 className="admin-modal-title">Order #{selectedOrder.id}</h2>
              <button onClick={() => setShowDetailModal(false)} className="admin-modal-close" aria-label="Close">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <div className="admin-modal-body space-y-5">
              {/* Summary grid */}
              <div className="admin-info-grid">
                {[
                  ['Customer',  selectedOrder.shipping_name || selectedOrder.user_name || 'N/A'],
                  ['Email',     selectedOrder.user_email || 'N/A'],
                  ['Status',    selectedOrder.status],
                  ['Payment',   selectedOrder.payment_method || 'N/A'],
                  ['Date',      new Date(selectedOrder.created_at).toLocaleString()],
                  ['Total',     `₹${parseFloat(selectedOrder.total_amount).toFixed(2)}`],
                ].map(([label, val]) => (
                  <div key={label}>
                    <p className="admin-info-label">{label}</p>
                    <p className="admin-info-value capitalize">{val}</p>
                  </div>
                ))}
              </div>

              {/* Shipping */}
              <div>
                <p className="admin-info-label mb-1">Shipping Address</p>
                <p className="text-sm" style={{ color: '#4B423E' }}>
                  {selectedOrder.shipping_address}, {selectedOrder.shipping_city},{' '}
                  {selectedOrder.shipping_state} – {selectedOrder.shipping_pincode}
                </p>
              </div>

              {/* Items */}
              <div>
                <p className="admin-info-label mb-2">Items</p>
                {detailLoading ? (
                  <div className="flex justify-center py-4">
                    <div className="admin-spinner" style={{ width: '1.5rem', height: '1.5rem' }} />
                  </div>
                ) : orderItems.length > 0 ? (
                  <div style={{ borderTop: '1px solid #F0EAE1' }}>
                    {orderItems.map((item, i) => (
                      <div
                        key={i}
                        className="flex justify-between items-center py-2.5 text-sm"
                        style={{ borderBottom: '1px solid #F0EAE1' }}
                      >
                        <div>
                          <p className="font-semibold" style={{ color: '#1E1B1A' }}>
                            {item.product_name || `Product #${item.product_id}`}
                          </p>
                          <p className="text-xs mt-0.5" style={{ color: '#776C65' }}>
                            Qty: {item.quantity}
                          </p>
                        </div>
                        <p className="font-semibold" style={{ color: '#1E1B1A' }}>
                          ₹{parseFloat(item.price).toFixed(2)}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm" style={{ color: '#776C65' }}>No items found</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Status Modal ── */}
      {showStatusModal && selectedOrder && (
        <div className="admin-modal-backdrop">
          <div className="admin-modal" style={{ maxWidth: '24rem' }}>
            <div className="admin-modal-header">
              <h2 className="admin-modal-title">Update Status</h2>
              <button onClick={() => setShowStatusModal(false)} className="admin-modal-close" aria-label="Close">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <div className="admin-modal-body space-y-4">
              <p className="text-sm" style={{ color: '#776C65' }}>Order #{selectedOrder.id}</p>
              <div>
                <label className="admin-label">New Status</label>
                <select
                  value={newStatus}
                  onChange={e => setNewStatus(e.target.value)}
                  className="admin-input admin-select"
                >
                  {ORDER_STATUSES.map(s => (
                    <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="admin-modal-footer">
              <button
                onClick={() => setShowStatusModal(false)}
                disabled={isSubmitting}
                className="admin-btn secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateStatus}
                disabled={isSubmitting}
                className="admin-btn primary"
              >
                {isSubmitting ? 'Saving…' : 'Update Status'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default Orders;
