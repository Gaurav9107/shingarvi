import { useState, useEffect } from 'react';
import { Edit2, Trash2, Search, X, Plus, Image as ImageIcon } from 'lucide-react';
import AdminLayout from '../layouts/AdminLayout';
import toast from 'react-hot-toast';
import axiosInstance from '../api/axiosInstance';
import ImageUploadField from '../components/ui/ImageUploadField';
import '../admin.css';

const emptyForm = {
  name: '', slug: '', description: '', imageUrl: '', isActive: true,
};

const generateSlug = name =>
  name.toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-');

const Categories = () => {
  const [categories, setCategories]         = useState([]);
  const [loading, setLoading]               = useState(false);
  const [searchTerm, setSearchTerm]         = useState('');
  const [showModal, setShowModal]           = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [isSubmitting, setIsSubmitting]     = useState(false);
  const [formData, setFormData]             = useState(emptyForm);
  const [formErrors, setFormErrors]         = useState({});

  useEffect(() => { loadCategories(); }, []);

  const loadCategories = async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get('/categories/admin');
      setCategories(Array.isArray(data) ? data : []);
    } catch { toast.error('Failed to load categories'); }
    finally { setLoading(false); }
  };

  const validate = () => {
    const errors = {};
    if (!formData.name.trim()) errors.name = 'Name is required';
    if (!formData.slug.trim()) errors.slug = 'Slug is required';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = e => {
    const { name, value, type, checked } = e.target;
    const newVal = type === 'checkbox' ? checked : value;
    setFormData(prev => ({
      ...prev,
      [name]: newVal,
      ...(name === 'name' && !editingCategory ? { slug: generateSlug(value) } : {}),
    }));
    if (formErrors[name]) setFormErrors(prev => ({ ...prev, [name]: '' }));
  };

  const openAdd = () => {
    setEditingCategory(null);
    setFormData(emptyForm);
    setFormErrors({});
    setShowModal(true);
  };

  const openEdit = c => {
    setEditingCategory(c);
    setFormData({
      name:        c.name        || '',
      slug:        c.slug        || '',
      description: c.description || '',
      imageUrl:    c.image_url   || '',
      isActive:    c.is_active !== 0,
    });
    setFormErrors({});
    setShowModal(true);
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!validate()) return;
    setIsSubmitting(true);
    const payload = {
      name:        formData.name,
      description: formData.description || null,
      imageUrl:    formData.imageUrl    || null,
      isActive:    formData.isActive,
    };
    try {
      if (editingCategory) {
        await axiosInstance.put(`/categories/${editingCategory.id}`, payload);
        toast.success('Category updated');
      } else {
        await axiosInstance.post('/categories', payload);
        toast.success('Category created');
      }
      setShowModal(false);
      await loadCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save category');
    } finally { setIsSubmitting(false); }
  };

  const handleDelete = async id => {
    if (!window.confirm('Delete this category? This may fail if products are attached.')) return;
    try {
      await axiosInstance.delete(`/categories/${id}`);
      toast.success('Category deleted');
      await loadCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete category');
    }
  };

  const filtered = categories.filter(c =>
    (c.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.slug || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <AdminLayout>
      <div className="admin-page">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="admin-page-title">Categories</h1>
          <button onClick={openAdd} className="admin-btn primary">
            <Plus className="w-4 h-4" /> Add Category
          </button>
        </div>

        {/* Search */}
        <div className="admin-search-wrap">
          <Search className="search-icon" />
          <input
            type="text"
            placeholder="Search by name or slug…"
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
                    {['Image', 'Name', 'Slug', 'Parent', 'Status', 'Actions'].map(h => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(c => (
                    <tr key={c.id}>
                      <td>
                        {c.image_url ? (
                          <img src={c.image_url} alt={c.name} className="w-11 h-11 object-cover rounded-lg border border-[#ECE5DB]" />
                        ) : (
                          <div className="admin-thumb-placeholder">
                            <ImageIcon className="w-4 h-4" />
                          </div>
                        )}
                      </td>
                      <td className="primary-col">{c.name}</td>
                      <td>
                        <span className="font-mono text-xs" style={{ color: '#584E49' }}>{c.slug}</span>
                      </td>
                      <td style={{ color: '#776C65' }}>
                        {c.parent_name || <span style={{ color: '#C8B9A7' }}>—</span>}
                      </td>
                      <td>
                        <span className={`admin-badge ${c.is_active !== 0 ? 'active' : 'inactive'}`}>
                          {c.is_active !== 0 ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1 justify-center">
                          <button
                            onClick={() => openEdit(c)}
                            className="admin-action-btn edit"
                            title="Edit"
                            aria-label="Edit category"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(c.id)}
                            className="admin-action-btn delete"
                            title="Delete"
                            aria-label="Delete category"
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
              <p>No categories found</p>
              <button onClick={openAdd} className="admin-btn primary sm">
                <Plus className="w-3.5 h-3.5" /> Create First Category
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Modal ── */}
      {showModal && (
        <div className="admin-modal-backdrop">
          <div className="admin-modal" style={{ maxWidth: '30rem' }}>
            <div className="admin-modal-header">
              <h2 className="admin-modal-title">
                {editingCategory ? 'Edit Category' : 'Add Category'}
              </h2>
              <button onClick={() => setShowModal(false)} className="admin-modal-close" aria-label="Close">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="admin-modal-body space-y-4">
                {/* Name */}
                <div>
                  <label className="admin-label">
                    Name <span style={{ color: '#C0392B' }}>*</span>
                  </label>
                  <input
                    name="name" value={formData.name} onChange={handleChange}
                    placeholder="e.g. Earrings"
                    className={`admin-input ${formErrors.name ? 'error' : ''}`}
                  />
                  {formErrors.name && <p className="admin-field-error">{formErrors.name}</p>}
                </div>

                {/* Slug */}
                <div>
                  <label className="admin-label">Slug (auto-generated)</label>
                  <input
                    name="slug" value={formData.slug} onChange={handleChange}
                    placeholder="earrings"
                    className="admin-input"
                    readOnly
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="admin-label">Description</label>
                  <textarea
                    name="description" value={formData.description} onChange={handleChange}
                    rows={3} placeholder="Category description…"
                    className="admin-input admin-textarea"
                  />
                </div>

                {/* Image */}
                <ImageUploadField
                  label="Category Image"
                  value={formData.imageUrl}
                  onChange={url => setFormData(prev => ({ ...prev, imageUrl: url }))}
                  previewClass="w-full h-28"
                />

                {/* Active */}
                <label className="admin-checkbox-wrap">
                  <input
                    type="checkbox" name="isActive" checked={formData.isActive} onChange={handleChange}
                  />
                  <span>Active</span>
                </label>
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button" onClick={() => setShowModal(false)}
                  disabled={isSubmitting} className="admin-btn secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="admin-btn primary">
                  {isSubmitting ? 'Saving…' : editingCategory ? 'Update Category' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default Categories;
