import { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Search, X } from 'lucide-react';
import AdminLayout from '../layouts/AdminLayout';
import toast from 'react-hot-toast';
import axiosInstance from '../api/axiosInstance';
import ImageUploadField from '../components/ui/ImageUploadField';
import '../admin.css';

const MATERIALS = ['Gold', 'Silver', 'Platinum', 'Diamond', 'Kundan', 'Oxidised', 'Artificial'];

const emptyForm = {
  name: '', categoryId: '', materialType: '',
  price: '', discount: '0', deliveryDays: '5',
  description: '', careInstructions: '', stock: '0',
  images: [],
  imageInput: '',
  isActive: true,
};

const Products = () => {
  const [products, setProducts]             = useState([]);
  const [categories, setCategories]         = useState([]);
  const [loading, setLoading]               = useState(false);
  const [searchTerm, setSearchTerm]         = useState('');
  const [showModal, setShowModal]           = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [isSubmitting, setIsSubmitting]     = useState(false);
  const [formData, setFormData]             = useState(emptyForm);
  const [formErrors, setFormErrors]         = useState({});

  useEffect(() => { loadProducts(); loadCategories(); }, []);

  const loadProducts = async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get('/products');
      setProducts(Array.isArray(data) ? data : []);
    } catch { toast.error('Failed to load products'); }
    finally { setLoading(false); }
  };

  const loadCategories = async () => {
    try {
      const { data } = await axiosInstance.get('/categories/admin');
      setCategories(Array.isArray(data) ? data : []);
    } catch { console.warn('Could not load categories'); }
  };

  const validate = () => {
    const errors = {};
    if (!formData.name.trim())     errors.name         = 'Product name is required';
    if (!formData.categoryId)      errors.categoryId   = 'Category is required';
    if (!formData.price)           errors.price        = 'Price is required';
    if (!formData.materialType)    errors.materialType = 'Material is required';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = e => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    if (formErrors[name]) setFormErrors(prev => ({ ...prev, [name]: '' }));
  };

  const addImageUrl = () => {
    const url = formData.imageInput.trim();
    if (!url) return;
    setFormData(prev => ({ ...prev, images: [...prev.images, url], imageInput: '' }));
  };

  const removeImage = idx =>
    setFormData(prev => ({ ...prev, images: prev.images.filter((_, i) => i !== idx) }));

  const openAdd = () => {
    setEditingProduct(null);
    setFormData(emptyForm);
    setFormErrors({});
    setShowModal(true);
  };

  const openEdit = p => {
    setEditingProduct(p);
    let imagesArr = [];
    if (Array.isArray(p.images)) {
      imagesArr = p.images.map(img => String(img).trim()).filter(Boolean);
    } else if (typeof p.images === 'string' && p.images.trim()) {
      imagesArr = p.images.split(',').map(u => u.trim()).filter(Boolean);
    }
    setFormData({
      name:             p.name             || '',
      categoryId:       p.category_id      || '',
      materialType:     p.material_type    || '',
      price:            p.price            ?? '',
      discount:         p.discount         ?? '0',
      deliveryDays:     p.delivery_days    ?? '5',
      description:      p.description      || '',
      careInstructions: p.care_instructions || '',
      stock:            p.stock            ?? '0',
      images:           imagesArr,
      imageInput:       '',
      isActive:         p.is_active !== 0,
    });
    setFormErrors({});
    setShowModal(true);
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!validate()) return;
    setIsSubmitting(true);

    let finalImages = [...formData.images];
    if (formData.imageInput?.trim() && !finalImages.includes(formData.imageInput.trim())) {
      finalImages.push(formData.imageInput.trim());
    }

    const payload = {
      name:             formData.name,
      categoryId:       formData.categoryId,
      materialType:     formData.materialType,
      price:            Number(formData.price),
      discount:         Number(formData.discount || 0),
      deliveryDays:     Number(formData.deliveryDays || 5),
      description:      formData.description,
      careInstructions: formData.careInstructions || null,
      stock:            Number(formData.stock || 0),
      images:           finalImages,
      isActive:         formData.isActive,
    };
    try {
      if (editingProduct) {
        await axiosInstance.put(`/products/${editingProduct.id || editingProduct._id}`, payload);
        toast.success('Product updated');
      } else {
        await axiosInstance.post('/products', payload);
        toast.success('Product created');
      }
      setShowModal(false);
      await loadProducts();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save product');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async id => {
    if (!window.confirm('Delete this product?')) return;
    try {
      await axiosInstance.delete(`/products/${id}`);
      toast.success('Product deleted');
      await loadProducts();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete product');
    }
  };

  const getCategoryName = categoryId => {
    const cat = categories.find(c => String(c.id || c._id) === String(categoryId));
    return cat?.name || cat?.parent_name || '—';
  };

  const filtered = products.filter(p =>
    (p.name || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  /* Stock badge helper */
  const stockBadge = stock => {
    if (stock > 5) return 'in-stock';
    if (stock > 0) return 'low';
    return 'out';
  };
  const stockLabel = stock => {
    if (stock > 5) return stock;
    if (stock > 0) return `Low (${stock})`;
    return 'Out';
  };

  return (
    <AdminLayout>
      <div className="admin-page">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="admin-page-title">Products</h1>
          <button onClick={openAdd} className="admin-btn primary">
            <Plus className="w-4 h-4" /> Add Product
          </button>
        </div>

        {/* Search */}
        <div className="admin-search-wrap">
          <Search className="search-icon" />
          <input
            type="text"
            placeholder="Search by name…"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="admin-search-input"
          />
        </div>

        {/* Table */}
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
                    {['Image', 'Name', 'Category', 'Price', 'Stock', 'Status', 'Actions'].map(h => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(p => {
                    const img = Array.isArray(p.images) ? p.images[0] : null;
                    return (
                      <tr key={p.id}>
                        <td>
                          {img ? (
                            <img src={img} alt={p.name} className="w-11 h-11 object-cover rounded-lg border border-[#ECE5DB]" />
                          ) : (
                            <div className="admin-thumb-placeholder">
                              <span className="text-[10px]">No img</span>
                            </div>
                          )}
                        </td>
                        <td className="primary-col">{p.name}</td>
                        <td>{p.subcategory_name || getCategoryName(p.category_id)}</td>
                        <td>
                          <span className="font-semibold" style={{ color: '#1E1B1A' }}>
                            ₹{parseFloat(p.price || 0).toFixed(2)}
                          </span>
                          {p.discount > 0 && (
                            <span className="ml-1 text-xs" style={{ color: '#1E6B37' }}>
                              ({p.discount}% off)
                            </span>
                          )}
                        </td>
                        <td>
                          <span className={`admin-badge ${stockBadge(p.stock)}`}>
                            {stockLabel(p.stock)}
                          </span>
                        </td>
                        <td>
                          <span className={`admin-badge ${p.is_active !== 0 ? 'active' : 'inactive'}`}>
                            {p.is_active !== 0 ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td>
                          <div className="flex items-center gap-1 justify-center">
                            <button
                              onClick={() => openEdit(p)}
                              className="admin-action-btn edit"
                              title="Edit"
                              aria-label="Edit product"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(p.id)}
                              className="admin-action-btn delete"
                              title="Delete"
                              aria-label="Delete product"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-empty-state">
              <p>No products found</p>
              <button onClick={openAdd} className="admin-btn primary sm">
                <Plus className="w-3.5 h-3.5" /> Add First Product
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Modal ── */}
      {showModal && (
        <div className="admin-modal-backdrop">
          <div className="admin-modal" style={{ maxWidth: '42rem' }}>
            <div className="admin-modal-header">
              <h2 className="admin-modal-title">
                {editingProduct ? 'Edit Product' : 'Add Product'}
              </h2>
              <button onClick={() => setShowModal(false)} className="admin-modal-close" aria-label="Close">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="admin-modal-body">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                  {/* Name */}
                  <div className="sm:col-span-2">
                    <label className="admin-label">
                      Product Name <span style={{ color: '#C0392B' }}>*</span>
                    </label>
                    <input
                      name="name" value={formData.name} onChange={handleChange}
                      placeholder="e.g. Gold Choker Necklace"
                      className={`admin-input ${formErrors.name ? 'error' : ''}`}
                    />
                    {formErrors.name && <p className="admin-field-error">{formErrors.name}</p>}
                  </div>

                  {/* Category */}
                  <div>
                    <label className="admin-label">
                      Category <span style={{ color: '#C0392B' }}>*</span>
                    </label>
                    <select
                      name="categoryId" value={formData.categoryId} onChange={handleChange}
                      className={`admin-input admin-select ${formErrors.categoryId ? 'error' : ''}`}
                    >
                      <option value="">Select category</option>
                      {categories.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.parent_name ? `${c.parent_name} › ${c.name}` : c.name}
                        </option>
                      ))}
                    </select>
                    {formErrors.categoryId && <p className="admin-field-error">{formErrors.categoryId}</p>}
                  </div>

                  {/* Material */}
                  <div>
                    <label className="admin-label">
                      Material <span style={{ color: '#C0392B' }}>*</span>
                    </label>
                    <select
                      name="materialType" value={formData.materialType} onChange={handleChange}
                      className={`admin-input admin-select ${formErrors.materialType ? 'error' : ''}`}
                    >
                      <option value="">Select material</option>
                      {MATERIALS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                    {formErrors.materialType && <p className="admin-field-error">{formErrors.materialType}</p>}
                  </div>

                  {/* Price */}
                  <div>
                    <label className="admin-label">
                      Price (₹) <span style={{ color: '#C0392B' }}>*</span>
                    </label>
                    <input
                      type="number" name="price" value={formData.price} onChange={handleChange}
                      min="0" step="0.01" placeholder="0"
                      className={`admin-input ${formErrors.price ? 'error' : ''}`}
                    />
                    {formErrors.price && <p className="admin-field-error">{formErrors.price}</p>}
                  </div>

                  {/* Discount */}
                  <div>
                    <label className="admin-label">Discount (%)</label>
                    <input
                      type="number" name="discount" value={formData.discount} onChange={handleChange}
                      min="0" max="100" placeholder="0"
                      className="admin-input"
                    />
                  </div>

                  {/* Stock */}
                  <div>
                    <label className="admin-label">Stock</label>
                    <input
                      type="number" name="stock" value={formData.stock} onChange={handleChange}
                      min="0" placeholder="0"
                      className="admin-input"
                    />
                  </div>

                  {/* Delivery Days */}
                  <div>
                    <label className="admin-label">Delivery Days</label>
                    <input
                      type="number" name="deliveryDays" value={formData.deliveryDays} onChange={handleChange}
                      min="1" placeholder="5"
                      className="admin-input"
                    />
                  </div>

                  {/* Description */}
                  <div className="sm:col-span-2">
                    <label className="admin-label">Description</label>
                    <textarea
                      name="description" value={formData.description} onChange={handleChange}
                      rows={3} placeholder="Product description…"
                      className="admin-input admin-textarea"
                    />
                  </div>

                  {/* Care Instructions */}
                  <div className="sm:col-span-2">
                    <label className="admin-label">Care Instructions</label>
                    <input
                      name="careInstructions" value={formData.careInstructions} onChange={handleChange}
                      placeholder="e.g. Avoid water contact"
                      className="admin-input"
                    />
                  </div>

                  {/* Images */}
                  <div className="sm:col-span-2">
                    <label className="admin-label">Product Images (URLs)</label>
                    <div className="mb-3">
                      <ImageUploadField
                        label="Upload Image or Paste URL"
                        value={formData.imageInput}
                        onChange={(url) => {
                          if (!url) return;
                          setFormData(prev => ({
                            ...prev,
                            images: prev.images.includes(url) ? prev.images : [...prev.images, url],
                            imageInput: '',
                          }));
                        }}
                        previewClass="w-full h-24"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        name="imageInput" value={formData.imageInput} onChange={handleChange}
                        placeholder="Paste image URL and click Add"
                        className="admin-input flex-1"
                      />
                      <button type="button" onClick={addImageUrl} className="admin-btn secondary">
                        Add
                      </button>
                    </div>
                    {formData.images.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {formData.images.map((url, i) => (
                          <div key={i} className="relative group w-20 h-20">
                            <img
                              src={url} alt=""
                              className="w-20 h-20 object-cover rounded-lg border border-[#ECE5DB]"
                            />
                            <button
                              type="button" onClick={() => removeImage(i)}
                              className="absolute top-0.5 right-0.5 w-5 h-5 bg-red-500 text-white rounded-full text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                              aria-label="Remove image"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Active */}
                  <div className="sm:col-span-2">
                    <label className="admin-checkbox-wrap">
                      <input
                        type="checkbox" name="isActive" checked={formData.isActive} onChange={handleChange}
                      />
                      <span>Active (visible on storefront)</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button" onClick={() => setShowModal(false)}
                  disabled={isSubmitting} className="admin-btn secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="admin-btn primary">
                  {isSubmitting ? 'Saving…' : editingProduct ? 'Update Product' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default Products;
