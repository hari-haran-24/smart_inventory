import { useEffect, useState } from 'react';
import API from '../utils/api';
import Modal from '../components/Modal';
import { FiPlus, FiTrash2, FiShield, FiUser } from 'react-icons/fi';

export default function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ username:'', email:'', password:'', role:'staff' });

  useEffect(() => { fetchUsers(); }, []);

  const fetchUsers = async () => {
    try { setUsers((await API.get('/auth/users')).data); } catch (err) { console.error(err); } finally { setLoading(false); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await API.post('/auth/register', form);
      setModalOpen(false); setForm({ username:'', email:'', password:'', role:'staff' }); fetchUsers();
    } catch (err) { alert(err.response?.data?.message || 'Error creating user.'); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this user?')) return;
    try { await API.delete(`/auth/users/${id}`); fetchUsers(); } catch (err) { alert(err.response?.data?.message || 'Error.'); }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>User Management</h1><p>Manage system users (Admin only)</p></div>
        <button className="btn btn-primary" onClick={()=>setModalOpen(true)}><FiPlus /> Add User</button>
      </div>

      {loading ? <div className="page-loader">Loading...</div> : (
        <div className="card"><table className="table">
          <thead><tr><th>Username</th><th>Email</th><th>Role</th><th>Created</th><th>Actions</th></tr></thead>
          <tbody>
            {users.map(u => (
              <tr key={u.user_id}>
                <td className="fw-medium"><FiUser style={{marginRight:6}}/>{u.username}</td><td>{u.email}</td>
                <td><span className={`badge ${u.role==='admin'?'badge-primary':'badge-info'}`}><FiShield style={{marginRight:4}}/>{u.role}</span></td>
                <td>{new Date(u.created_at).toLocaleDateString()}</td>
                <td><button className="btn-icon btn-delete" onClick={()=>handleDelete(u.user_id)}><FiTrash2/></button></td>
              </tr>))}
          </tbody></table></div>
      )}

      <Modal isOpen={modalOpen} onClose={()=>setModalOpen(false)} title="Create New User">
        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-group"><label>Username *</label><input type="text" required value={form.username} onChange={e=>setForm({...form,username:e.target.value})}/></div>
          <div className="form-group"><label>Email *</label><input type="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></div>
          <div className="form-group"><label>Password *</label><input type="password" required minLength={6} value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></div>
          <div className="form-group"><label>Role</label>
            <select value={form.role} onChange={e=>setForm({...form,role:e.target.value})}>
              <option value="staff">Staff</option><option value="admin">Admin</option>
            </select></div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={()=>setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create User</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
