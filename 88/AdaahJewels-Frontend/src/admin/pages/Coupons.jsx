import { useState, useEffect } from 'react';
import { Edit2, Trash2, Search, X, Plus, History } from 'lucide-react';
import AdminLayout from '../layouts/AdminLayout';
import toast from 'react-hot-toast';
import axiosInstance from '../api/axiosInstance';
import '../admin.css';

const Coupons = () => {
  const [coupons, setCoupons]           = useState([]);
  const [selectedCouponId, setSelectedCouponId] = useState(null);
  const [loading, setLoading]           = useState(true);
  const [selectionSaving, setSelectionSaving] = useState(false);
  const [searchTerm, setSearchTerm]     = useState('');
  const [showModal, setShowModal]       = useState(false);
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [historyCoupon, setHistoryCoupon] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData]         = useState({
    code: '', discountType: 'percentage', discountValue: '',
    maxUses: '', validFrom: '', validTo: '', isActive: true,         oneTimePerUser: true,
    newUsersOnly: false,
  });
  const [formErrors, setFormErrors]     = useState({});

  const loadCoupons = async () => {
    try {
      setLoading(true);
      const [{ data }, { data: selection }] = await Promise.all([
        axiosInstance.get('/coupons'),
        axiosInstance.get('/coupons/selection'),
      ]);
      setCoupons(Array.isArray(data) ? data : []);
      setSelectedCouponId(selection?.couponId || null);
    } catch { toast.error('Failed to load coupons'); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    let mounted = true;
    Promise.all([
      axiosInstance.get('/coupons'),
      axiosInstance.get('/coupons/selection'),
    ])
      .then(([{ data }, { data: selection }]) => {
        if (mounted) {
          setCoupons(Array.isArray(data) ? data : []);
          setSelectedCouponId(selection?.couponId || null);
        }
      })
      .catch(() => {
        if (mounted) toast.error('Failed to load coupons');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const validate = () => {
    const errors = {};
    if (!/^[A-Z0-9_-]{3,30}$/i.test(formData.code.trim())) {
      errors.code = 'Use 3–30 letters, numbers, hyphens, or underscores';
    }
    if (!formData.discountValue || +formData.discountValue <= 0
      || (formData.discountType === 'percentage' && +formData.discountValue > 100)) {
      errors.discountValue = formData.discountType === 'percentage'
        ? 'Enter a percentage greater than 0 and no more than 100'
        : 'Discount must be greater than 0';
    }
    if (formData.maxUses && (!Number.isInteger(Number(formData.maxUses)) || Number(formData.maxUses) < 1)) {
      errors.maxUses = 'Maximum uses must be a positive whole number';
    }
    if (formData.validFrom && formData.validTo && formData.validFrom > formData.validTo) {
      errors.validTo = 'Valid To must be on or after Valid From';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = e => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    if (formErrors[name]) setFormErrors(prev => ({ ...prev, [name]: '' }));
  };

  const openAdd = () => {
    setEditingCoupon(null);
    setFormData({ code: '', discountType: 'percentage', discountValue: '', maxUses: '', validFrom: '', validTo: '', isActive: true, oneTimePerUser: true, newUsersOnly: false });
    setFormErrors({});
    setShowModal(true);
  };

  const openEdit = c => {
    setEditingCoupon(c);
    setFormData({
      code:          c.code || '',
      discountType:  c.discount_type || 'percentage',
      discountValue: c.discount_value ?? '',
      maxUses:       c.max_uses ?? '',
      validFrom:     c.valid_from ? c.valid_from.split('T')[0] : '',
      validTo:       c.valid_to   ? c.valid_to.split('T')[0]   : '',
      isActive:      c.is_active !== 0,
      oneTimePerUser: c.one_time_per_user === true || c.one_time_per_user === 1,
      newUsersOnly: c.new_users_only === true || c.new_users_only === 1,
    });
    setFormErrors({});
    setShowModal(true);
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!validate()) return;
    setIsSubmitting(true);
    const payload = {
      code:          formData.code.toUpperCase(),
      discountType:  formData.discountType,
      discountValue: Number(formData.discountValue),
      maxUses:       formData.maxUses ? Number(formData.maxUses) : null,
      validFrom:     formData.validFrom || null,
      validTo:       formData.validTo   || null,
      isActive:      formData.isActive,
      oneTimePerUser: formData.oneTimePerUser,
      newUsersOnly: formData.newUsersOnly,
    };
    try {
      if (editingCoupon) {
        await axiosInstance.put(`/coupons/${editingCoupon.id}`, payload);
        toast.success('Coupon updated');
      } else {
        await axiosInstance.post('/coupons', payload);
        toast.success('Coupon created');
      }
      setShowModal(false);
      await loadCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save coupon');
    } finally { setIsSubmitting(false); }
  };

  const handleDelete = async id => {
    if (!window.confirm('Delete this coupon?')) return;
    try {
      await axiosInstance.delete(`/coupons/${id}`);
      toast.success('Coupon deleted');
      await loadCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete coupon');
    }
  };

  const handleWebsiteCouponSelection = async couponId => {
    setSelectionSaving(true);
    try {
      const { data } = await axiosInstance.put('/coupons/selection', { couponId });
      setSelectedCouponId(data.couponId || null);
      toast.success(couponId ? 'Website coupon updated' : 'Website coupon deactivated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update website coupon');
    } finally {
      setSelectionSaving(false);
    }
  };

  const filtered = coupons.filter(c =>
    (c.code || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getCouponStatus = coupon => {
    const now = new Date();
    if (coupon.is_active === 0 || coupon.is_active === false) return 'Inactive';
    if (coupon.valid_from && new Date(coupon.valid_from) > now) return 'Scheduled';
    if (coupon.valid_to && new Date(coupon.valid_to) < now) return 'Expired';
    if (coupon.max_uses && coupon.used_count >= coupon.max_uses) return 'Exhausted';
    return 'Active';
  };

  return (
    <AdminLayout>
      <div className="admin-page">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="admin-page-title">Coupons</h1>
            <p className="text-sm mt-1" style={{ color: '#776C65' }}>
              Choose which single coupon is displayed and accepted on the website.
            </p>
          </div>
          <button onClick={openAdd} className="admin-btn primary">
            <Plus className="w-4 h-4" /> Add Coupon
          </button>
        </div>

        {/* Search */}
        <div className="admin-search-wrap">
          <Search className="search-icon" />
          <input
            type="text"
            placeholder="Search by code…"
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
                    {['Code', 'Discount Type', 'Discount', 'Usage', 'Expiry Date', 'Status', 'Website', 'History', 'Actions'].map(h => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(c => (
                    <tr key={c.id}>
                      <td>
                        <span className="font-mono font-bold text-sm" style={{ color: '#1E1B1A' }}>
                          {c.code}
                        </span>
                      </td>
                      <td style={{ color: '#584E49' }}>
                        {c.discount_type === 'percentage' ? 'Percentage' : 'Fixed amount'}
                      </td>
                      <td style={{ color: '#1E1B1A', fontWeight: 600 }}>
                        {c.discount_type === 'percentage' ? `${c.discount_value}%` : `₹${c.discount_value}`}
                      </td>
                      <td style={{ color: '#584E49' }}>
                        <span className="block">
                          {c.used_count || 0}{c.max_uses ? ` / ${c.max_uses}` : ' / ∞'}
                        </span>
                        <span className="block text-xs">
                          {c.one_time_per_user ? 'Once / customer' : 'Multi-use'}
                        </span>
                      </td>
                      <td style={{ color: '#584E49' }}>
                        {c.valid_to ? new Date(c.valid_to).toLocaleDateString() : 'No expiry'}
                      </td>
                      <td>
                        <span className={`admin-badge ${getCouponStatus(c) === 'Active' ? 'active' : 'inactive'}`}>
                          {getCouponStatus(c)}
                        </span>
                      </td>
                      <td>
                        {selectedCouponId === c.id ? (
                          <div className="flex flex-col items-center gap-1">
                            <span className="admin-badge active">On website</span>
                            <button
                              type="button"
                              disabled={selectionSaving}
                              onClick={() => handleWebsiteCouponSelection(null)}
                              className="text-xs font-semibold underline disabled:opacity-50"
                              style={{ color: '#7D2C46' }}
                            >
                              Deactivate
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={selectionSaving || getCouponStatus(c) !== 'Active'}
                            onClick={() => handleWebsiteCouponSelection(c.id)}
                            className="text-xs font-semibold underline disabled:opacity-40 disabled:cursor-not-allowed"
                            style={{ color: '#7D2C46' }}
                            title={getCouponStatus(c) !== 'Active' ? 'Only active, available coupons can be selected' : 'Display this coupon on the website'}
                          >
                            Set live
                          </button>
                        )}
                      </td>
                      <td>
                        <button
                          onClick={() => setHistoryCoupon(c)}
                          className="admin-action-btn edit"
                          title="Usage history"
                          aria-label={`View usage history for ${c.code}`}
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                      </td>
                      <td>
                        <div className="flex items-center gap-1 justify-center">
                          <button onClick={() => openEdit(c)} className="admin-action-btn edit" title="Edit" aria-label="Edit coupon">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleDelete(c.id)} className="admin-action-btn delete" title="Delete" aria-label="Delete coupon">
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
              <p>No coupons found</p>
              <button onClick={openAdd} className="admin-btn primary sm">
                <Plus className="w-3.5 h-3.5" /> Create First Coupon
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Modal ── */}
      {showModal && (
        <div className="admin-modal-backdrop">
          <div className="admin-modal" style={{ maxWidth: '28rem' }}>
            <div className="admin-modal-header">
              <h2 className="admin-modal-title">
                {editingCoupon ? 'Edit Coupon' : 'Add Coupon'}
              </h2>
              <button onClick={() => setShowModal(false)} className="admin-modal-close" aria-label="Close">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="admin-modal-body space-y-4">
                {/* Code */}
                <div>
                  <label className="admin-label">Code <span style={{ color: '#C0392B' }}>*</span></label>
                  <input
                    name="code" value={formData.code} onChange={handleChange}
                    placeholder="e.g. WELCOME50"
                    className={`admin-input font-mono uppercase ${formErrors.code ? 'error' : ''}`}
                  />
                  {formErrors.code && <p className="admin-field-error">{formErrors.code}</p>}
                </div>

                {/* Discount Type */}
                <div>
                  <label className="admin-label">Discount Type</label>
                  <select name="discountType" value={formData.discountType} onChange={handleChange} className="admin-input admin-select">
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (₹)</option>
                  </select>
                </div>

                {/* Discount Value */}
                <div>
                  <label className="admin-label">Discount Value <span style={{ color: '#C0392B' }}>*</span></label>
                  <input
                    type="number" name="discountValue" value={formData.discountValue} onChange={handleChange}
                    min="0" step="0.01" placeholder="0"
                    className={`admin-input ${formErrors.discountValue ? 'error' : ''}`}
                  />
                  {formErrors.discountValue && <p className="admin-field-error">{formErrors.discountValue}</p>}
                </div>

                {/* Max Uses */}
                <div>
                  <label className="admin-label">Max Uses <span className="font-normal" style={{ color: '#776C65' }}>(blank = unlimited)</span></label>
                  <input
                    type="number" name="maxUses" value={formData.maxUses} onChange={handleChange}
                    min="1" step="1" placeholder="unlimited"
                    className={`admin-input ${formErrors.maxUses ? 'error' : ''}`}
                  />
                  {formErrors.maxUses && <p className="admin-field-error">{formErrors.maxUses}</p>}
                </div>

                <label className="admin-checkbox-wrap">
                  <input
                    type="checkbox"
                    name="oneTimePerUser"
                    checked={formData.oneTimePerUser}
                    onChange={handleChange}
                  />
                  <span>Each customer can redeem this coupon once</span>
                </label>
                <label className="admin-checkbox-wrap">
                  <input
                    type="checkbox"
                    name="newUsersOnly"
                    checked={formData.newUsersOnly}
                    onChange={handleChange}
                  />
                  <span>New Users Only</span>
                </label>

                {/* Valid period */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="admin-label">Valid From</label>
                    <input
                      type="date" name="validFrom" value={formData.validFrom} onChange={handleChange}
                      className="admin-input"
                    />
                  </div>
                  <div>
                    <label className="admin-label">Valid To</label>
                    <input
                      type="date" name="validTo" value={formData.validTo} onChange={handleChange}
                      className={`admin-input ${formErrors.validTo ? 'error' : ''}`}
                    />
                    {formErrors.validTo && <p className="admin-field-error">{formErrors.validTo}</p>}
                  </div>
                </div>

                {/* Active */}
                <label className="admin-checkbox-wrap">
                  <input type="checkbox" name="isActive" checked={formData.isActive} onChange={handleChange} />
                  <span>Active</span>
                </label>
              </div>

              <div className="admin-modal-footer">
                <button type="button" onClick={() => setShowModal(false)} disabled={isSubmitting} className="admin-btn secondary">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="admin-btn primary">
                  {isSubmitting ? 'Saving…' : editingCoupon ? 'Update Coupon' : 'Create Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {historyCoupon && (
        <div className="admin-modal-backdrop">
          <div className="admin-modal" style={{ maxWidth: '42rem' }}>
            <div className="admin-modal-header">
              <h2 className="admin-modal-title">{historyCoupon.code} — Usage History</h2>
              <button onClick={() => setHistoryCoupon(null)} className="admin-modal-close" aria-label="Close usage history">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <div className="admin-modal-body">
              {historyCoupon.usage_history?.length ? (
                <div className="admin-table-wrap">
                  <table className="admin-data-table">
                    <thead>
                      <tr>
                        {['Customer', 'Order', 'Discount', 'Status', 'Used At'].map(h => <th key={h}>{h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {historyCoupon.usage_history.map((usage, index) => (
                        <tr key={`${usage.user_id}-${usage.order_id || index}`}>
                          <td>
                            <span className="font-medium">{usage.customer_name || 'Customer'}</span>
                            {usage.customer_email && <span className="block text-xs">{usage.customer_email}</span>}
                          </td>
                          <td>{usage.order_id || 'Payment pending'}</td>
                          <td>₹{Number(usage.discount_amount || 0).toFixed(2)}</td>
                          <td>
                            <span className={`admin-badge ${usage.status === 'redeemed' ? 'active' : 'inactive'}`}>
                              {usage.status === 'redeemed' ? 'Redeemed' : 'Pending'}
                            </span>
                          </td>
                          <td>{usage.used_at ? new Date(usage.used_at).toLocaleString() : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="admin-empty-state"><p>No usage history yet</p></div>
              )}
            </div>
            <div className="admin-modal-footer">
              <button onClick={() => setHistoryCoupon(null)} className="admin-btn secondary">Close</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default Coupons;
