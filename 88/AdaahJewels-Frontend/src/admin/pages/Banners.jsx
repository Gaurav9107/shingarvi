import { useState, useEffect } from 'react';
import { Edit2, Trash2, Search, X, Plus, Image as ImageIcon } from 'lucide-react';
import AdminLayout from '../layouts/AdminLayout';
import toast from 'react-hot-toast';
import axiosInstance from '../api/axiosInstance';
import ImageUploadField from '../components/ui/ImageUploadField';
import '../admin.css';

const POSITIONS = ['hero', 'story'];
const HIDDEN_POSITIONS = new Set(['sidebar', 'category', 'footer']);

const Banners = () => {
  const [banners, setBanners]             = useState([]);
  const [loading, setLoading]             = useState(false);
  const [searchTerm, setSearchTerm]       = useState('');
  const [showModal, setShowModal]         = useState(false);
  const [editingBanner, setEditingBanner] = useState(null);
  const [isSubmitting, setIsSubmitting]   = useState(false);
  const [formData, setFormData]           = useState({
    title: '', imageUrl: '', link: '',
    position: 'hero', displayOrder: 0, isActive: true,
  });
  const [formErrors, setFormErrors]       = useState({});

  useEffect(() => { loadBanners(); }, []);

  const loadBanners = async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get('/banners/admin');
      setBanners(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Failed to load banners');
    } finally {
      setLoading(false);
    }
  };

  const validate = () => {
    const errors = {};
    if (!formData.title.trim())    errors.title    = 'Title is required';
    if (!formData.imageUrl.trim()) errors.imageUrl = 'Image URL is required';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = e => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    if (formErrors[name]) setFormErrors(prev => ({ ...prev, [name]: '' }));
  };

  const openAdd = () => {
    setEditingBanner(null);
    setFormData({ title: '', imageUrl: '', link: '', position: 'hero', displayOrder: 0, isActive: true });
    setFormErrors({});
    setShowModal(true);
  };

  const openEdit = b => {
    setEditingBanner(b);
    setFormData({
      title:        b.title        || '',
      imageUrl:     b.image_url    || '',
      link:         b.link         || '',
      position:     b.position     || 'hero',
      displayOrder: b.display_order ?? 0,
      isActive:     b.is_active !== 0,
    });
    setFormErrors({});
    setShowModal(true);
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!validate()) return;
    setIsSubmitting(true);
    const payload = {
      title:        formData.title,
      imageUrl:     formData.imageUrl,
      link:         formData.link || null,
      position:     formData.position,
      displayOrder: Number(formData.displayOrder),
      isActive:     formData.isActive,
    };
    try {
      if (editingBanner) {
        await axiosInstance.put(`/banners/${editingBanner.id}`, payload);
        toast.success('Banner updated');
      } else {
        await axiosInstance.post('/banners', payload);
        toast.success('Banner created');
      }
      setShowModal(false);
      await loadBanners();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save banner');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async id => {
    if (!window.confirm('Delete this banner?')) return;
    try {
      await axiosInstance.delete(`/banners/${id}`);
      toast.success('Banner deleted');
      await loadBanners();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete banner');
    }
  };

  const filtered = banners.filter(b =>
    !HIDDEN_POSITIONS.has((b.position || '').toLowerCase()) &&
    (b.title || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <AdminLayout>
      <div className="admin-page admin-page--banners">

        {/* ── Page Header ── */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="admin-page-title">Banners</h1>
          <button onClick={openAdd} className="admin-btn primary">
            <Plus className="w-4 h-4" /> Add Banner
          </button>
        </div>

        {/* ── Search ── */}
        <div className="admin-search-wrap">
          <Search className="search-icon" />
          <input
            type="text"
            placeholder="Search by title…"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="admin-search-input"
          />
        </div>

        {/* ── Table ── */}
        <div className="admin-card">
          {loading ? (
            <div className="admin-spinner-wrap">
              <div className="admin-spinner" />
            </div>
          ) : filtered.length > 0 ? (
            <div className="admin-table-wrap">
              <table className="admin-data-table">
                <thead>
                  <tr>
                    {['Image', 'Title', 'Position', 'Order', 'Status', 'Actions'].map(h => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(b => (
                    <tr key={b.id}>
                      <td>
                        {b.image_url ? (
                          <img
                            src={b.image_url}
                            alt={b.title}
                            className="w-16 h-10 object-cover rounded-lg"
                            style={{ border: '1px solid #ECE5DB' }}
                          />
                        ) : (
                          <div
                            className="flex items-center justify-center rounded-lg"
                            style={{ width: '4rem', height: '2.5rem', background: '#F0EAE1', color: '#776C65' }}
                          >
                            <ImageIcon className="w-4 h-4" />
                          </div>
                        )}
                      </td>
                      <td className="primary-col">{b.title}</td>
                      <td>
                        <span className="capitalize">{b.position}</span>
                      </td>
                      <td>{b.display_order ?? 0}</td>
                      <td>
                        <span className={`admin-badge ${b.is_active !== 0 ? 'active' : 'inactive'}`}>
                          {b.is_active !== 0 ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1 justify-center">
                          <button
                            onClick={() => openEdit(b)}
                            className="admin-action-btn edit"
                            title="Edit"
                            aria-label="Edit banner"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(b.id)}
                            className="admin-action-btn delete"
                            title="Delete"
                            aria-label="Delete banner"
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
              <p>No banners found</p>
              <button onClick={openAdd} className="admin-btn primary sm">
                <Plus className="w-3.5 h-3.5" /> Create First Banner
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
                {editingBanner ? 'Edit Banner' : 'Add Banner'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="admin-modal-close"
                aria-label="Close"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="admin-modal-body space-y-4">

                {/* Title */}
                <div>
                  <label className="admin-label">
                    Title <span style={{ color: '#C0392B' }}>*</span>
                  </label>
                  <input
                    name="title"
                    value={formData.title}
                    onChange={handleChange}
                    placeholder="e.g. Summer Sale"
                    className={`admin-input ${formErrors.title ? 'error' : ''}`}
                  />
                  {formErrors.title && (
                    <p className="admin-field-error">{formErrors.title}</p>
                  )}
                </div>

                {/* Image upload */}
                <div>
                  <ImageUploadField
                    label="Banner Image *"
                    required
                    value={formData.imageUrl}
                    onChange={url => {
                      setFormData(prev => ({ ...prev, imageUrl: url || '' }));
                      if (formErrors.imageUrl) setFormErrors(prev => ({ ...prev, imageUrl: '' }));
                    }}
                    error={formErrors.imageUrl}
                    previewClass="w-full h-28"
                  />
                  {formErrors.imageUrl && (
                    <p className="admin-field-error">{formErrors.imageUrl}</p>
                  )}
                </div>

                {/* Link */}
                <div>
                  <label className="admin-label">
                    Link <span className="font-normal" style={{ color: '#776C65' }}>(optional)</span>
                  </label>
                  <input
                    name="link"
                    value={formData.link}
                    onChange={handleChange}
                    placeholder="/shop?category=…"
                    className="admin-input"
                  />
                </div>

                {/* Position + Display Order */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="admin-label">Position</label>
                    <select
                      name="position"
                      value={formData.position}
                      onChange={handleChange}
                      className="admin-input admin-select"
                    >
                      {POSITIONS.map(p => (
                        <option key={p} value={p}>
                          {p.charAt(0).toUpperCase() + p.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="admin-label">Display Order</label>
                    <input
                      type="number"
                      name="displayOrder"
                      value={formData.displayOrder}
                      onChange={handleChange}
                      min="0"
                      className="admin-input"
                    />
                  </div>
                </div>

                {/* Active toggle */}
                <label className="admin-checkbox-wrap">
                  <input
                    type="checkbox"
                    name="isActive"
                    checked={formData.isActive}
                    onChange={handleChange}
                  />
                  <span>Active (show on storefront)</span>
                </label>

              </div>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  disabled={isSubmitting}
                  className="admin-btn secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="admin-btn primary"
                >
                  {isSubmitting ? 'Saving…' : editingBanner ? 'Update Banner' : 'Create Banner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default Banners;
