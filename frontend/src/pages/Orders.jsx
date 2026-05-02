import { useEffect, useState } from 'react';
import API from '../utils/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import { FiPlus, FiCheck, FiX, FiEye, FiFilter } from 'react-icons/fi';

export default function Orders() {
  const { isAdmin } = useAuth();
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [statusFilter, setStatusFilter] = useState(new URLSearchParams(window.location.search).get('status') || '');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailModal, setDetailModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderItems, setOrderItems] = useState([{ product_id:'', quantity:1, unit_price:0 }]);
  const [supplierId, setSupplierId] = useState('');

  useEffect(() => { fetchOrders(); fetchSuppliers(); fetchProducts(); }, [statusFilter]);

  const fetchOrders = async () => {
    try { const params = {}; if (statusFilter) params.status = statusFilter;
      const res = await API.get('/orders', { params }); setOrders(res.data);
    } catch {} finally { setLoading(false); }
  };
  const fetchSuppliers = async () => { try { const data = (await API.get('/suppliers')).data; data.sort((a,b) => (b.rating || 0) - (a.rating || 0)); setSuppliers(data); } catch {} };
  const fetchProducts = async () => { try { setProducts((await API.get('/products')).data); } catch {} };

  const viewOrder = async (id) => {
    try { setSelectedOrder((await API.get(`/orders/${id}`)).data); setDetailModal(true); } catch { alert('Error.'); }
  };
  const addItem = () => setOrderItems([...orderItems, { product_id:'', quantity:1, unit_price:0 }]);
  const removeItem = (i) => { if (orderItems.length===1) return; setOrderItems(orderItems.filter((_,idx)=>idx!==i)); };
  const updateItem = (i, field, value) => {
    const u = [...orderItems]; u[i][field] = value;
    if (field==='product_id') { const p = products.find(p=>p.product_id===parseInt(value)); if (p) u[i].unit_price=p.unit_price; }
    setOrderItems(u);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!supplierId) return alert('Select a supplier.');
    const valid = orderItems.filter(i=>i.product_id && i.quantity>0);
    if (!valid.length) return alert('Add at least one product.');
    try {
      await API.post('/orders', { supplier_id:parseInt(supplierId), items:valid.map(i=>({...i, product_id:parseInt(i.product_id), quantity:parseInt(i.quantity), unit_price:parseFloat(i.unit_price)})) });
      setModalOpen(false); setSupplierId(''); setOrderItems([{product_id:'',quantity:1,unit_price:0}]); fetchOrders();
    } catch (err) { alert(err.response?.data?.message||'Error.'); }
  };

  const completeOrder = async (id) => {
    if (!confirm('Complete this order? Stock will be updated.')) return;
    try { await API.patch(`/orders/${id}/complete`); fetchOrders(); } catch (err) { alert(err.response?.data?.message||'Error.'); }
  };
  const cancelOrder = async (id) => {
    if (!confirm('Cancel this order?')) return;
    try { await API.patch(`/orders/${id}/cancel`); fetchOrders(); } catch (err) { alert(err.response?.data?.message||'Error.'); }
  };

  const total = orderItems.reduce((s,i)=>s+(i.quantity*i.unit_price),0);

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Orders</h1><p>Manage purchase orders</p></div>
        <button className="btn btn-primary" onClick={()=>setModalOpen(true)}><FiPlus /> Create Order</button>
      </div>
      <div className="filters">
        <div className="filter-group"><FiFilter />
          <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>
            <option value="">All Status</option><option value="pending">Pending</option>
            <option value="completed">Completed</option><option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>
      {loading ? <div className="page-loader">Loading...</div> : (
        <div className="card"><table className="table">
          <thead><tr><th>Order #</th><th>Supplier</th><th>Products</th><th>Amount</th><th>Date</th><th>Status</th><th>By</th><th>Actions</th></tr></thead>
          <tbody>
            {orders.length===0 ? <tr><td colSpan="7" className="text-center text-muted">No orders.</td></tr> :
            orders.map(o=>(
              <tr key={o.order_id}>
                <td className="fw-medium">#{o.order_id}</td><td>{o.supplier_name}</td>
                <td style={{fontSize:'0.8rem', maxWidth:'200px', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}} title={o.product_names}>
                  {o.product_names || '—'}
                </td>
                <td>₹{Number(o.total_amount).toLocaleString()}</td><td>{new Date(o.order_date).toLocaleDateString()}</td>
                <td><span className={`badge badge-${o.status==='completed'?'success':o.status==='pending'?'warning':'danger'}`}>{o.status}</span></td>
                <td>{o.created_by_name||'—'}</td>
                <td><div className="action-btns">
                  <button className="btn-icon" onClick={()=>viewOrder(o.order_id)} title="View"><FiEye/></button>
                  {o.status==='pending'&&<><button className="btn-icon btn-edit" onClick={()=>completeOrder(o.order_id)} title="Complete"><FiCheck/></button>
                  {isAdmin && <button className="btn-icon btn-delete" onClick={()=>cancelOrder(o.order_id)} title="Cancel"><FiX/></button>}</>}
                </div></td>
              </tr>))}
          </tbody></table></div>
      )}

      <Modal isOpen={modalOpen} onClose={()=>setModalOpen(false)} title="Create Purchase Order">
        <form onSubmit={handleCreate} className="modal-form">
          <div className="form-group"><label>Supplier *</label>
            <select required value={supplierId} onChange={e=>setSupplierId(e.target.value)}>
              <option value="">Select supplier</option>{suppliers.map(s=><option key={s.supplier_id} value={s.supplier_id}>{s.name} (★ {Number(s.rating||0).toFixed(1)})</option>)}
            </select></div>
          <h4 style={{margin:'1rem 0 .5rem'}}>Order Items</h4>
          {orderItems.map((item,i)=>(
            <div key={i} className="form-row" style={{alignItems:'flex-end'}}>
              <div className="form-group" style={{flex:2}}><label>Product</label>
                <select value={item.product_id} onChange={e=>updateItem(i,'product_id',e.target.value)} required>
                  <option value="">Select</option>{products.map(p=><option key={p.product_id} value={p.product_id}>{p.name} ({p.sku}) - Stock: {p.quantity}</option>)}
                </select></div>
              <div className="form-group"><label>Qty</label><input type="number" min="1" value={item.quantity} onChange={e=>updateItem(i,'quantity',e.target.value)} required/></div>
              <div className="form-group"><label>Price</label><input type="number" min="0" step="0.01" value={item.unit_price} onChange={e=>updateItem(i,'unit_price',e.target.value)}/></div>
              <button type="button" className="btn-icon btn-delete" onClick={()=>removeItem(i)} style={{marginBottom:'.5rem'}}><FiX/></button>
            </div>
          ))}
          <button type="button" className="btn btn-secondary" onClick={addItem} style={{marginBottom:'1rem'}}><FiPlus/> Add Item</button>
          <div className="order-total"><strong>Total: ₹{total.toLocaleString()}</strong></div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={()=>setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Order</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={detailModal} onClose={()=>setDetailModal(false)} title={`Order #${selectedOrder?.order_id}`}>
        {selectedOrder&&(<div>
          <div className="detail-grid">
            <div><strong>Supplier:</strong> {selectedOrder.supplier_name}</div>
            <div><strong>Status:</strong> <span className={`badge badge-${selectedOrder.status==='completed'?'success':selectedOrder.status==='pending'?'warning':'danger'}`}>{selectedOrder.status}</span></div>
            <div><strong>Date:</strong> {new Date(selectedOrder.order_date).toLocaleString()}</div>
            <div><strong>Total:</strong> ₹{Number(selectedOrder.total_amount).toLocaleString()}</div>
          </div>
          <h4 style={{margin:'1rem 0 .5rem'}}>Items</h4>
          <table className="table"><thead><tr><th>Product</th><th>SKU</th><th>Qty</th><th>Price</th><th>Subtotal</th></tr></thead>
            <tbody>{selectedOrder.items?.map((item,i)=>(
              <tr key={i}><td>{item.product_name}</td><td><code>{item.sku}</code></td><td>{item.quantity}</td>
                <td>₹{Number(item.unit_price).toLocaleString()}</td><td>₹{(item.quantity*item.unit_price).toLocaleString()}</td></tr>
            ))}</tbody></table>
        </div>)}
      </Modal>
    </div>
  );
}
