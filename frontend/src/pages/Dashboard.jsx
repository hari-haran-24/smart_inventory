import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../utils/api';
import Modal from '../components/Modal';
import { FiPackage, FiTruck, FiShoppingCart, FiAlertTriangle, FiDollarSign, FiClock, FiRefreshCw, FiPlus } from 'react-icons/fi';

export default function Dashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [suppliers, setSuppliers] = useState([]);
  const [restockModal, setRestockModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [restockForm, setRestockForm] = useState({ supplier_id: '', quantity: 10, unit_price: 0 });

  const fetchDashboard = () => {
    API.get('/reports/dashboard').then(res => setData(res.data)).catch(console.error).finally(() => setLoading(false));
  };

  const fetchSuppliers = async () => {
    try {
      const res = await API.get('/suppliers');
      setSuppliers(res.data);
    } catch {}
  };

  const openRestock = async (p) => {
    try {
      const res = await API.get(`/products`); // Fetch current prices/suppliers
      const fullProduct = res.data.find(prod => prod.product_id === p.product_id);
      setSelectedProduct(fullProduct || p);
      setRestockForm({
        supplier_id: fullProduct?.supplier_id || '',
        quantity: Math.max(1, (p.reorder_level * 2) - p.quantity),
        unit_price: fullProduct?.unit_price || 0
      });
      setRestockModal(true);
    } catch { alert('Error loading product details.'); }
  };

  const handleQuickRestock = async (e) => {
    e.preventDefault();
    try {
      await API.post('/orders', {
        supplier_id: parseInt(restockForm.supplier_id),
        items: [{
          product_id: selectedProduct.product_id,
          quantity: parseInt(restockForm.quantity),
          unit_price: parseFloat(restockForm.unit_price)
        }]
      });
      alert('Purchase order created successfully!');
      setRestockModal(false);
      fetchDashboard();
    } catch (err) {
      alert(err.response?.data?.message || 'Error creating order.');
    }
  };

  const handleAutoReorder = async () => {
    try {
      const res = await API.post('/orders/auto-reorder');
      alert(res.data.message);
      fetchDashboard();
    } catch (err) {
      alert('Error during auto-reorder.');
    }
  };

  useEffect(() => { 
    fetchDashboard(); 
    fetchSuppliers(); 

    const handleUpdate = () => fetchDashboard();
    window.addEventListener('inventory-updated', handleUpdate);
    return () => window.removeEventListener('inventory-updated', handleUpdate);
  }, []);

  if (loading) return <div className="page-loader">Loading dashboard...</div>;
  if (!data) return <div className="page-loader">Failed to load dashboard.</div>;

  const statCards = [
    { label: 'Total Products', value: data.totalProducts, icon: <FiPackage />, color: '#6366f1', link: '/products' },
    { label: 'Total Suppliers', value: data.totalSuppliers, icon: <FiTruck />, color: '#22d3ee', link: '/suppliers' },
    { label: 'Total Orders', value: data.totalOrders, icon: <FiShoppingCart />, color: '#10b981', link: '/orders' },
    { label: 'Pending Orders', value: data.pendingOrders, icon: <FiClock />, color: '#f59e0b', link: '/orders?status=pending' },
    { label: 'Low Stock (≤15)', value: data.lowStockCount, icon: <FiAlertTriangle />, color: '#f97316', link: '/reports?tab=lowstock' },
    { label: 'Critical Stock (≤5)', value: data.criticalStockCount || 0, icon: <FiAlertTriangle />, color: '#ef4444', link: '/reports?tab=lowstock' },
    { label: 'Inventory Value', value: `₹${Number(data.totalInventoryValue).toLocaleString()}`, icon: <FiDollarSign />, color: '#8b5cf6', link: '/reports' },
  ];

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Dashboard</h1><p>Overview of your inventory system</p></div>
        <div style={{display:'flex', gap:'10px'}}>
          <button className="btn btn-secondary" onClick={handleAutoReorder}>
            <FiRefreshCw /> Smart Auto-Reorder
          </button>
        </div>
      </div>
      <div className="stats-grid">
        {statCards.map((card, i) => (
          <div key={i} className="stat-card" onClick={() => card.link && navigate(card.link)} style={{ cursor: card.link ? 'pointer' : 'default' }}>
            <div className="stat-icon" style={{ background: card.color + '20', color: card.color }}>{card.icon}</div>
            <div className="stat-info"><h3>{card.value}</h3><p>{card.label}</p></div>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <div className="card">
          <h3 className="card-title">⚠️ Low Stock Alerts</h3>
          {data.lowStockProducts.length === 0 ? <p className="text-muted">All products are well stocked! ✅</p> : (
            <table className="table"><thead><tr><th>Product</th><th>Stock</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>{data.lowStockProducts.map(p => (
                <tr key={p.product_id}>
                  <td>
                    <div className="fw-medium">{p.name}</div>
                    <code style={{fontSize:'0.75rem'}}>{p.sku}</code>
                  </td>
                  <td>
                    <span className={`badge ${p.stock_status === 'critical' ? 'badge-danger' : 'badge-warning'}`}>{p.quantity}</span>
                    <div style={{fontSize:'0.7rem', color:'var(--text-secondary)'}}>Alert: ≤{p.reorder_level} | Stop: ≤{p.stop_limit}</div>
                  </td>
                  <td>
                    {p.stock_status === 'critical' 
                      ? <span className="badge badge-danger">🚨 STOP</span>
                      : <span className="badge badge-warning">⚠️ Low</span>
                    }
                  </td>
                  <td>
                    <button className="btn btn-primary btn-sm" style={{padding:'0.4rem 0.8rem', fontSize:'0.75rem'}} onClick={() => openRestock(p)}>
                      <FiPlus /> Restock
                    </button>
                  </td>
                </tr>
              ))}</tbody></table>
          )}
        </div>
        <div className="card">
          <h3 className="card-title">🕐 Recent Orders</h3>
          {data.recentOrders.length === 0 ? <p className="text-muted">No orders yet.</p> : (
            <table className="table"><thead><tr><th>Order #</th><th>Supplier</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>{data.recentOrders.map(o => (
                <tr key={o.order_id}><td>#{o.order_id}</td><td>{o.supplier_name}</td>
                  <td>₹{Number(o.total_amount).toLocaleString()}</td>
                  <td><span className={`badge badge-${o.status === 'completed' ? 'success' : o.status === 'pending' ? 'warning' : 'danger'}`}>{o.status}</span></td></tr>
              ))}</tbody></table>
          )}
        </div>
      </div>
      <Modal isOpen={restockModal} onClose={() => setRestockModal(false)} title={`Quick Restock: ${selectedProduct?.name}`}>
        <form onSubmit={handleQuickRestock} className="modal-form">
          <div className="form-group">
            <label>Supplier *</label>
            <select required value={restockForm.supplier_id} onChange={e => setRestockForm({...restockForm, supplier_id: e.target.value})}>
              <option value="">Select Supplier</option>
              {suppliers.map(s => <option key={s.supplier_id} value={s.supplier_id}>{s.name}</option>)}
            </select>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Quantity *</label>
              <input type="number" min="1" required value={restockForm.quantity} onChange={e => setRestockForm({...restockForm, quantity: e.target.value})} />
            </div>
            <div className="form-group">
              <label>Unit Price (₹)</label>
              <input type="number" min="0" step="0.01" value={restockForm.unit_price} onChange={e => setRestockForm({...restockForm, unit_price: e.target.value})} />
            </div>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setRestockModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Purchase Order</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
