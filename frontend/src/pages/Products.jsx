import { useEffect, useState } from 'react';
import API from '../utils/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import { FiPlus, FiEdit2, FiTrash2, FiSearch, FiAlertTriangle, FiShoppingCart, FiDownload } from 'react-icons/fi';

export default function Products() {
  const { isAdmin } = useAuth();
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [sellModalOpen, setSellModalOpen] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [sellProduct, setSellProduct] = useState(null);
  const [sellQuantity, setSellQuantity] = useState(1);
  const [form, setForm] = useState({ name:'', sku:'', category:'', quantity:0, unit_price:0, reorder_level:15, stop_limit:5, supplier_id:'' });

  useEffect(() => { 
    fetchProducts(); 
    fetchSuppliers(); 
    fetchCategories(); 

    const handleUpdate = () => fetchProducts();
    window.addEventListener('inventory-updated', handleUpdate);
    return () => window.removeEventListener('inventory-updated', handleUpdate);
  }, [search, categoryFilter]);

  const fetchProducts = async () => {
    try {
      const params = {};
      if (search) params.search = search;
      if (categoryFilter) params.category = categoryFilter;
      const res = await API.get('/products', { params });
      setProducts(res.data);
    } catch (err) { console.error(err); } finally { setLoading(false); }
  };
  const fetchSuppliers = async () => { try { const res = await API.get('/suppliers'); setSuppliers(res.data); } catch {} };
  const fetchCategories = async () => { try { const res = await API.get('/products/categories'); setCategories(res.data); } catch {} };

  const openAdd = () => { setEditProduct(null); setForm({ name:'', sku:'', category:'', quantity:0, unit_price:0, reorder_level:15, stop_limit:5, supplier_id:'' }); setModalOpen(true); };
  const openEdit = (p) => { setEditProduct(p); setForm({ name:p.name, sku:p.sku, category:p.category||'', quantity:p.quantity, unit_price:p.unit_price, reorder_level:p.reorder_level, stop_limit:p.stop_limit||5, supplier_id:p.supplier_id||'' }); setModalOpen(true); };
  const openSell = (p) => { setSellProduct(p); setSellQuantity(1); setSellModalOpen(true); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editProduct) await API.put(`/products/${editProduct.product_id}`, form);
      else await API.post('/products', form);
      setModalOpen(false); fetchProducts(); fetchCategories();
    } catch (err) { alert(err.response?.data?.message || 'Error saving product.'); }
  };

  const handleSell = async (e) => {
    e.preventDefault();
    try {
      await API.post(`/products/${sellProduct.product_id}/sell`, { quantity: sellQuantity });
      setSellModalOpen(false); fetchProducts();
    } catch (err) { alert(err.response?.data?.message || 'Error recording sale.'); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this product?')) return;
    try { await API.delete(`/products/${id}`); fetchProducts(); } catch { alert('Error deleting.'); }
  };

  const exportCSV = () => {
    if (!products.length) return;
    const headers = ['ID', 'Name', 'SKU', 'Category', 'Quantity', 'Unit Price', 'Reorder Level', 'Stop Limit', 'Supplier'];
    const csvData = products.map(p => 
      [p.product_id, p.name, p.sku, p.category||'', p.quantity, p.unit_price, p.reorder_level, p.stop_limit||5, p.supplier_name||''].join(',')
    );
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...csvData].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "products_export.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Products</h1><p>Manage your inventory products</p></div>
        <div style={{display:'flex', gap:'10px'}}>
          <button className="btn btn-secondary" onClick={exportCSV}><FiDownload /> Export CSV</button>
          <button className="btn btn-primary" onClick={openAdd}><FiPlus /> Add Product</button>
        </div>
      </div>
      <div className="filters">
        <div className="search-box"><FiSearch /><input type="text" placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} /></div>
        <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
          <option value="">All Categories</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      {loading ? <div className="page-loader">Loading...</div> : (
        <div className="card"><table className="table">
          <thead><tr><th>Name</th><th>SKU</th><th>Category</th><th>Stock</th><th>Price</th><th>Alert (≤)</th><th>Stop (≤)</th><th>Supplier</th><th>Actions</th></tr></thead>
          <tbody>
            {products.length === 0 ? <tr><td colSpan="8" className="text-center text-muted">No products found.</td></tr> :
            products.map(p => (
              <tr key={p.product_id}>
                <td className="fw-medium">{p.name}</td><td><code>{p.sku}</code></td>
                <td><span className="badge">{p.category||'—'}</span></td>
                <td><span className={`badge ${p.quantity<=p.stop_limit?'badge-danger':p.quantity<=p.reorder_level?'badge-warning':'badge-success'}`}>
                  {p.quantity<=p.stop_limit&&<FiAlertTriangle style={{marginRight:4}}/>}{p.quantity}</span></td>
                <td>₹{Number(p.unit_price).toLocaleString()}</td><td>{p.reorder_level}</td><td>{p.stop_limit||5}</td><td>{p.supplier_name||'—'}</td>
                <td><div className="action-btns">
                  <button className="btn-icon" onClick={()=>openSell(p)} title="Simulate Sale" style={{color: '#10b981'}}><FiShoppingCart/></button>
                  <button className="btn-icon btn-edit" onClick={()=>openEdit(p)} title="Edit"><FiEdit2/></button>
                  {isAdmin && <button className="btn-icon btn-delete" onClick={()=>handleDelete(p.product_id)} title="Delete"><FiTrash2/></button>}
                </div></td>
              </tr>))}
          </tbody></table></div>
      )}
      <Modal isOpen={modalOpen} onClose={()=>setModalOpen(false)} title={editProduct?'Edit Product':'Add Product'}>
        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-row">
            <div className="form-group"><label>Name *</label><input type="text" required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></div>
            <div className="form-group"><label>SKU *</label><input type="text" required value={form.sku} onChange={e=>setForm({...form,sku:e.target.value})}/></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>Category</label><input type="text" value={form.category} onChange={e=>setForm({...form,category:e.target.value})}/></div>
            <div className="form-group"><label>Supplier</label>
              <select value={form.supplier_id} onChange={e=>setForm({...form,supplier_id:e.target.value})}>
                <option value="">None</option>{suppliers.map(s=><option key={s.supplier_id} value={s.supplier_id}>{s.name}</option>)}
              </select></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>Quantity</label><input type="number" min="0" value={form.quantity} onChange={e=>setForm({...form,quantity:parseInt(e.target.value)||0})}/></div>
            <div className="form-group"><label>Unit Price (₹)</label><input type="number" min="0" step="0.01" value={form.unit_price} onChange={e=>setForm({...form,unit_price:parseFloat(e.target.value)||0})}/></div>
            <div className="form-group"><label>Reorder Level (Alert ≤)</label><input type="number" min="0" value={form.reorder_level} onChange={e=>setForm({...form,reorder_level:parseInt(e.target.value)||0})}/></div>
            <div className="form-group"><label>Stop Limit (Critical ≤)</label><input type="number" min="0" value={form.stop_limit} onChange={e=>setForm({...form,stop_limit:parseInt(e.target.value)||0})}/></div>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={()=>setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">{editProduct?'Update':'Add'} Product</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={sellModalOpen} onClose={()=>setSellModalOpen(false)} title={`Record Sale: ${sellProduct?.name}`}>
        <form onSubmit={handleSell} className="modal-form">
          <p style={{marginBottom: '1rem'}}>Current Stock: <strong className={sellProduct?.quantity <= sellProduct?.reorder_level ? 'text-danger' : 'text-success'}>{sellProduct?.quantity}</strong></p>
          <div className="form-group"><label>Quantity to Sell *</label>
            <input type="number" min="1" max={sellProduct?.quantity || 1} required value={sellQuantity} onChange={e=>setSellQuantity(parseInt(e.target.value)||1)}/>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={()=>setSellModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" style={{background: '#10b981', boxShadow: '0 4px 15px rgba(16, 185, 129, 0.3)'}}>Confirm Sale</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
