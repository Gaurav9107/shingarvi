import { useState, useEffect } from 'react';
import { Eye, Trash2, Search, X } from 'lucide-react';
import AdminLayout from '../layouts/AdminLayout';
import toast from 'react-hot-toast';
import axiosInstance from '../api/axiosInstance';
import '../admin.css';

const Customers = () => {
  const [customers, setCustomers]               = useState([]);
  const [loading, setLoading]                   = useState(false);
  const [searchTerm, setSearchTerm]             = useState('');
  const [showDetailModal, setShowDetailModal]   = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerOrders, setCustomerOrders]     = useState([]);
  const [detailLoading, setDetailLoading]       = useState(false);

  useEffect(() => { loadCustomers(); }, []);

  const loadCustomers = async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get('/users');
      setCustomers(Array.isArray(data) ? data : []);
    } catch { toast.error('Failed to load customers'); }
    finally { setLoading(false); }
  };

  const handleViewDetails = async (customer) => {
    setSelectedCustomer(customer);
    setCustomerOrders([]);
    setShowDetailModal(true);
    setDetailLoading(true);
    try {
      const { data } = await axiosInstance.get(`/users/${customer.id}/orders`);
      setCustomerOrders(Array.isArray(data) ? data : []);
    } catch { toast.error('Failed to load customer orders'); }
    finally { setDetailLoading(false); }
  };

  const handleDeleteCustomer = async (id) => {
    if (!window.confirm('Delete this customer? Their orders will remain.')) return;
    try {
      await axiosInstance.delete(`/users/${id}`);
      toast.success('Customer deleted');
      await loadCustomers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete customer');
    }
  };

  const filtered = customers.filter(c => {
    const t = searchTerm.toLowerCase();
    return (
      !t ||
      (c.name  || '').toLowerCase().includes(t) ||
      (c.email || '').toLowerCase().includes(t) ||
      (c.phone || '').toLowerCase().includes(t)
    );
  });

  return (
    <AdminLayout>
      <div className="admin-page">
        {/* Header */}
        <h1 className="admin-page-title">Customers</h1>

        {/* Search */}
        <div className="admin-search-wrap">
          <Search className="search-icon" />
          <input
            type="text"
            placeholder="Search by name, email or phone…"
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
                    {['Name', 'Email', 'Phone', 'Orders', 'Spent', 'Joined', 'Actions'].map(h => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(c => (
                    <tr key={c.id}>
                      <td className="primary-col">{c.name}</td>
                      <td style={{ color: '#584E49' }}>{c.email}</td>
                      <td style={{ color: '#584E49' }}>{c.phone || '—'}</td>
                      <td style={{ color: '#1E1B1A', fontWeight: 600 }}>{c.total_orders || 0}</td>
                      <td style={{ color: '#1E1B1A', fontWeight: 600 }}>
                        ₹{parseFloat(c.total_spent || 0).toFixed(2)}
                      </td>
                      <td>
                        <span className="text-xs" style={{ color: '#776C65' }}>
                          {new Date(c.created_at).toLocaleDateString()}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1 justify-center">
                          <button
                            onClick={() => handleViewDetails(c)}
                            className="admin-action-btn view"
                            title="View"
                            aria-label="View customer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteCustomer(c.id)}
                            className="admin-action-btn delete"
                            title="Delete"
                            aria-label="Delete customer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
              <p>No customers found</p>
            </div>
          )}
        </div>
      </div>

      {/* ── Detail Modal ── */}
      {showDetailModal && selectedCustomer && (
        <div className="admin-modal-backdrop">
          <div className="admin-modal" style={{ maxWidth: '42rem' }}>
            <div className="admin-modal-header">
              <h2 className="admin-modal-title">{selectedCustomer.name}</h2>
              <button onClick={() => setShowDetailModal(false)} className="admin-modal-close" aria-label="Close">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <div className="admin-modal-body space-y-5">
              {/* Customer info */}
              <div className="admin-info-grid">
                {[
                  ['Email',   selectedCustomer.email],
                  ['Phone',   selectedCustomer.phone || '—'],
                  ['Orders',  selectedCustomer.total_orders || 0],
                  ['Total Spent', `₹${parseFloat(selectedCustomer.total_spent || 0).toFixed(2)}`],
                  ['Joined',  new Date(selectedCustomer.created_at).toLocaleDateString()],
                ].map(([label, val]) => (
                  <div key={label}>
                    <p className="admin-info-label">{label}</p>
                    <p className="admin-info-value">{val}</p>
                  </div>
                ))}
              </div>

              {/* Order history */}
              <div>
                <p className="admin-info-label mb-2">Order History</p>
                {detailLoading ? (
                  <div className="flex justify-center py-4">
                    <div className="admin-spinner" style={{ width: '1.5rem', height: '1.5rem' }} />
                  </div>
                ) : customerOrders.length > 0 ? (
                  <div style={{ borderTop: '1px solid #F0EAE1' }}>
                    {customerOrders.map(o => (
                      <div
                        key={o.id}
                        className="flex justify-between items-center py-2.5 text-sm"
                        style={{ borderBottom: '1px solid #F0EAE1' }}
                      >
                        <div>
                          <p className="font-mono font-semibold text-xs" style={{ color: '#70243A' }}>
                            #{o.id}
                          </p>
                          <p className="text-xs mt-0.5" style={{ color: '#776C65' }}>
                            {new Date(o.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-sm" style={{ color: '#1E1B1A' }}>
                            ₹{parseFloat(o.total_amount).toFixed(2)}
                          </p>
                          <span className={`admin-badge ${o.status || 'pending'}`} style={{ marginTop: '0.25rem', display: 'inline-flex' }}>
                            {o.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm" style={{ color: '#776C65' }}>No orders yet</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default Customers;
