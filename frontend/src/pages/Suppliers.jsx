import { useEffect, useState } from 'react';
import API from '../utils/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import { FiPlus, FiEdit2, FiTrash2, FiSearch, FiStar } from 'react-icons/fi';

export default function Suppliers() {
  const { isAdmin } = useAuth();
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editSupplier, setEditSupplier] = useState(null);
  const [form, setForm] = useState({ name:'', contact_person:'', email:'', phone:'', address:'', rating:0 });

  useEffect(() => { fetchSuppliers(); }, [search]);

  const fetchSuppliers = async () => {
    try {
      const params = {}; if (search) params.search = search;
      const res = await API.get('/suppliers', { params }); setSuppliers(res.data);
    } catch {} finally { setLoading(false); }
  };

  const openAdd = () => { setEditSupplier(null); setForm({ name:'', contact_person:'', email:'', phone:'', address:'', rating:0 }); setModalOpen(true); };
  const openEdit = (s) => { setEditSupplier(s); setForm({ name:s.name, contact_person:s.contact_person||'', email:s.email||'', phone:s.phone||'', address:s.address||'', rating:s.rating||0 }); setModalOpen(true); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editSupplier) await API.put(`/suppliers/${editSupplier.supplier_id}`, form);
      else await API.post('/suppliers', form);
      setModalOpen(false); fetchSuppliers();
    } catch (err) { alert(err.response?.data?.message || 'Error.'); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this supplier?')) return;
    try { await API.delete(`/suppliers/${id}`); fetchSuppliers(); } catch { alert('Error.'); }
  };

  const renderStars = (rating) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) stars.push(<FiStar key={i} className={i <= Math.round(rating) ? 'star-filled' : 'star-empty'} />);
    return <span className="stars">{stars}</span>;
  };

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Suppliers</h1><p>Manage your suppliers</p></div>
        <button className="btn btn-primary" onClick={openAdd}><FiPlus /> Add Supplier</button>
      </div>
      <div className="filters">
        <div className="search-box"><FiSearch /><input type="text" placeholder="Search suppliers..." value={search} onChange={e=>setSearch(e.target.value)} /></div>
      </div>
      {loading ? <div className="page-loader">Loading...</div> : (
        <div className="card"><table className="table">
          <thead><tr><th>Name</th><th>Contact</th><th>Email</th><th>Phone</th><th>Rating</th><th>Actions</th></tr></thead>
          <tbody>
            {suppliers.length===0 ? <tr><td colSpan="6" className="text-center text-muted">No suppliers.</td></tr> :
            suppliers.map(s => (
              <tr key={s.supplier_id}>
                <td className="fw-medium">{s.name}</td><td>{s.contact_person||'—'}</td><td>{s.email||'—'}</td><td>{s.phone||'—'}</td>
                <td>{renderStars(s.rating)}</td>
                <td><div className="action-btns">
                  <button className="btn-icon btn-edit" onClick={()=>openEdit(s)}><FiEdit2/></button>
                  {isAdmin && <button className="btn-icon btn-delete" onClick={()=>handleDelete(s.supplier_id)}><FiTrash2/></button>}
                </div></td>
              </tr>))}
          </tbody></table></div>
      )}
      <Modal isOpen={modalOpen} onClose={()=>setModalOpen(false)} title={editSupplier?'Edit Supplier':'Add Supplier'}>
        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-row">
            <div className="form-group"><label>Company Name *</label><input type="text" required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></div>
            <div className="form-group"><label>Contact Person</label><input type="text" value={form.contact_person} onChange={e=>setForm({...form,contact_person:e.target.value})}/></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>Email</label><input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></div>
            <div className="form-group"><label>Phone</label><input type="text" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></div>
          </div>
          <div className="form-group"><label>Address</label><textarea rows="2" value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></div>
          <div className="form-group"><label>Rating (0-5)</label><input type="number" min="0" max="5" step="0.1" value={form.rating} onChange={e=>setForm({...form,rating:parseFloat(e.target.value)||0})}/></div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={()=>setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">{editSupplier?'Update':'Add'} Supplier</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
