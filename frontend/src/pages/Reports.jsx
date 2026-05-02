import { useEffect, useState } from 'react';
import API from '../utils/api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, LineChart, Line } from 'recharts';
import { FiAlertTriangle } from 'react-icons/fi';

const COLORS = ['#6366f1', '#22d3ee', '#f59e0b', '#ef4444', '#10b981', '#8b5cf6', '#ec4899', '#14b8a6'];

export default function Reports() {
  const [activeTab, setActiveTab] = useState(new URLSearchParams(window.location.search).get('tab') || 'sales');
  const [salesData, setSalesData] = useState(null);
  const [stockData, setStockData] = useState(null);
  const [lowStock, setLowStock] = useState([]);
  const [interval, setIntervalVal] = useState('30 DAY');
  const [loading, setLoading] = useState(true);
  const [pieMode, setPieMode] = useState('total_value');
  const [products, setProducts] = useState([]);
  const [selectedProdId, setSelectedProdId] = useState('');
  const [prodHistory, setProdHistory] = useState(null);

  useEffect(() => { 
    fetchAll(true); // Initial load with spinner
    const timer = setInterval(() => fetchAll(false), 5000); // Background refresh
    return () => clearInterval(timer);
  }, [interval]);

  const fetchAll = async (initial = false) => {
    if (initial) setLoading(true);
    try {
      const [salesRes, stockRes, lowRes, prodRes] = await Promise.all([
        API.get('/reports/sales', { params: { interval } }),
        API.get('/reports/stock-movement', { params: { interval } }),
        API.get('/reports/low-inventory'),
        API.get('/products'),
      ]);
      setSalesData(salesRes.data);
      setStockData(stockRes.data);
      setLowStock(lowRes.data);
      setProducts(prodRes.data);
    } catch (err) { console.error(err); } finally { setLoading(false); }
  };

  const fetchProdHistory = async (id) => {
    if (!id) return setProdHistory(null);
    try {
      const res = await API.get(`/reports/product-history/${id}`, { params: { interval } });
      setProdHistory(res.data);
    } catch { console.error('Failed to fetch history'); }
  };

  useEffect(() => { if (selectedProdId) fetchProdHistory(selectedProdId); }, [selectedProdId, interval]);

  const tabs = [
    { id: 'sales', label: 'Sales Report' },
    { id: 'stock', label: 'Stock Movement' },
    { id: 'lowstock', label: 'Low Inventory' },
  ];

  if (loading) return <div className="page-loader">Loading reports...</div>;

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Reports & Analytics</h1><p>Insights into your inventory</p></div>
        <select className="days-select" value={interval} onChange={e=>setIntervalVal(e.target.value)}>
          <option value="1 HOUR">Last Hour</option>
          <option value="24 HOUR">Last 24 Hours</option>
          <option value="7 DAY">Last 7 Days</option>
          <option value="30 DAY">Last 30 Days</option>
          <option value="90 DAY">Last 90 Days</option>
        </select>
      </div>
      <div className="tabs">
        {tabs.map(t => <button key={t.id} className={`tab ${activeTab===t.id?'active':''}`} onClick={()=>setActiveTab(t.id)}>{t.label}</button>)}
      </div>

      {activeTab === 'sales' && salesData && (
        <>
          <div className="stats-grid" style={{marginBottom:'2rem'}}>
            <div className="stat-card">
              <div className="stat-info"><h3>₹{Number(salesData.summary.reduce((s,i)=>s+Number(i.total_amount), 0)).toLocaleString()}</h3><p>Total Revenue</p></div>
            </div>
            <div className="stat-card">
              <div className="stat-info"><h3>{salesData.stats.total_units || 0}</h3><p>Units Sold</p></div>
            </div>
            <div className="stat-card">
              <div className="stat-info"><h3>{salesData.stats.total_sales_count || 0}</h3><p>Sales Transactions</p></div>
            </div>
            <div className="stat-card">
              <div className="stat-info"><h3>₹{Number(salesData.summary.reduce((s,i)=>s+Number(i.total_amount), 0) * 0.3).toLocaleString()}</h3><p>Est. Profit (30%)</p></div>
            </div>
          </div>

          {salesData.stockOutRisk?.length > 0 && (
            <div className="card" style={{borderColor:'var(--danger)', marginBottom:'2rem', background:'rgba(239, 68, 68, 0.05)'}}>
              <h3 className="card-title" style={{color:'var(--danger)', display:'flex', alignItems:'center', gap:'10px'}}>
                <FiAlertTriangle /> Predictive Stock-Out Warning
              </h3>
              <p style={{fontSize:'0.9rem', marginBottom:'1rem'}}>The following items are selling fast and are projected to run out soon:</p>
              <div className="stats-grid" style={{gridTemplateColumns:'repeat(auto-fill, minmax(200px, 1fr))'}}>
                {salesData.stockOutRisk.map((risk, i) => (
                  <div key={i} className="stat-card" style={{padding:'10px', border:'1px solid rgba(239, 68, 68, 0.2)'}}>
                    <div className="fw-bold">{risk.name}</div>
                    <div className="text-danger" style={{fontSize:'0.85rem'}}>Out in ~{risk.hoursLeft} hours</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="report-grid">
            <div className="card"><h3 className="card-title">Sales Trends</h3>
              {salesData.summary.length===0 ? <p className="text-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={300}><LineChart data={salesData.summary}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" /><XAxis dataKey="date" stroke="#888" tick={{fontSize:12}} /><YAxis stroke="#888" />
                  <Tooltip contentStyle={{ background:'#1e1e2e', border:'1px solid #333', borderRadius:8 }} />
                  <Line type="monotone" dataKey="total_amount" stroke="#6366f1" strokeWidth={3} dot={{ r: 4 }} name="Revenue (₹)" />
                </LineChart></ResponsiveContainer>
              )}
            </div>

            <div className="card">
              <div className="card-header-flex">
                <h3 className="card-title">By Category</h3>
                <div className="pill-toggle">
                  <button className={pieMode==='total_value'?'active':''} onClick={()=>setPieMode('total_value')}>Value</button>
                  <button className={pieMode==='total_qty'?'active':''} onClick={()=>setPieMode('total_qty')}>Qty</button>
                </div>
              </div>
              {salesData.byCategory.length===0 ? <p className="text-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={300}><PieChart>
                  <Pie data={salesData.byCategory} dataKey={pieMode} nameKey="category" cx="50%" cy="50%" outerRadius={80} label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}>
                    {salesData.byCategory.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background:'#1e1e2e', border:'1px solid #333', borderRadius:8 }} /><Legend />
                </PieChart></ResponsiveContainer>
              )}
            </div>

            <div className="card" style={{gridColumn: 'span 1'}}>
              <h3 className="card-title">Top Products</h3>
              {salesData.topProducts.length === 0 ? <p className="text-muted">No sales yet.</p> : (
                <table className="table">
                  <thead><tr><th>Product</th><th>Qty Sold</th><th>Revenue</th></tr></thead>
                  <tbody>{salesData.topProducts.map((p,i) => (
                    <tr key={i}><td>{p.name}</td><td>{p.total_qty}</td><td>₹{Number(p.total_revenue).toLocaleString()}</td></tr>
                  ))}</tbody>
                </table>
              )}
            </div>

            <div className="card"><h3 className="card-title">By Supplier (Purchase Value)</h3>
              {salesData.bySupplier.length===0 ? <p className="text-muted">No data.</p> : (
                <ResponsiveContainer width="100%" height={300}><BarChart data={salesData.bySupplier}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" /><XAxis dataKey="supplier_name" stroke="#888" tick={{fontSize:11}} /><YAxis stroke="#888" />
                  <Tooltip contentStyle={{ background:'#1e1e2e', border:'1px solid #333', borderRadius:8 }} />
                  <Bar dataKey="total_amount" fill="#10b981" radius={[6,6,0,0]} name="Total (₹)" />
                </BarChart></ResponsiveContainer>
              )}
            </div>
          </div>
        </>
      )}

      {activeTab === 'stock' && stockData && (
        <>
          <div className="stats-grid" style={{marginBottom:'2rem'}}>
            <div className="stat-card">
              <div className="stat-info"><h3>{stockData.dailySummary.reduce((s,i)=>s+i.stock_in, 0)}</h3><p>Total Units In</p></div>
            </div>
            <div className="stat-card">
              <div className="stat-info"><h3>{stockData.dailySummary.reduce((s,i)=>s+i.stock_out, 0)}</h3><p>Total Units Out</p></div>
            </div>
            <div className="stat-card">
              <div className="stat-info">
                <h3 className={stockData.dailySummary.reduce((s,i)=>s+i.stock_in-i.stock_out, 0) >= 0 ? 'text-success' : 'text-danger'}>
                  {stockData.dailySummary.reduce((s,i)=>s+i.stock_in-i.stock_out, 0)}
                </h3>
                <p>Net Stock Change</p>
              </div>
            </div>
          </div>

          <div className="card" style={{marginBottom:'2rem'}}><h3 className="card-title">Stock Activity (In vs Out)</h3>
            {stockData.dailySummary.length===0 ? <p className="text-muted">No movements found.</p> : (
              <ResponsiveContainer width="100%" height={300}><BarChart data={stockData.dailySummary}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" /><XAxis dataKey="date" stroke="#888" tick={{fontSize:11}} /><YAxis stroke="#888" />
                <Tooltip contentStyle={{ background:'#1e1e2e', border:'1px solid #333', borderRadius:8 }} />
                <Legend />
                <Bar dataKey="stock_in" fill="#10b981" name="Stock In (Purchases)" radius={[4,4,0,0]} />
                <Bar dataKey="stock_out" fill="#ef4444" name="Stock Out (Sales)" radius={[4,4,0,0]} />
              </BarChart></ResponsiveContainer>
            )}
          </div>

          <div className="card" style={{marginBottom:'2rem'}}>
            <div className="card-header-flex">
              <h3 className="card-title">Product Drilldown: Stock Level History</h3>
              <select className="days-select" style={{width:'250px'}} value={selectedProdId} onChange={e=>setSelectedProdId(e.target.value)}>
                <option value="">Select a product to view history...</option>
                {products.map(p=><option key={p.product_id} value={p.product_id}>{p.name} ({p.sku})</option>)}
              </select>
            </div>
            {prodHistory ? (
              <ResponsiveContainer width="100%" height={300}><LineChart data={prodHistory.history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" /><XAxis dataKey="date" stroke="#888" tickFormatter={d=>new Date(d).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})} /><YAxis stroke="#888" />
                <Tooltip labelFormatter={d=>new Date(d).toLocaleString()} contentStyle={{ background:'#1e1e2e', border:'1px solid #333', borderRadius:8 }} />
                <Line type="stepAfter" dataKey="stock" stroke="#22d3ee" strokeWidth={3} dot={{ r: 4 }} name="Units in Stock" />
              </LineChart></ResponsiveContainer>
            ) : <p className="text-muted text-center py-5">Select a product to see how its stock has changed over time.</p>}
          </div>

          <div className="card">
            <h3 className="card-title">Detailed Movement Log</h3>
            {stockData.movements.length===0 ? <p className="text-muted">No stock movements.</p> : (
              <table className="table"><thead><tr><th>Date</th><th>Product</th><th>SKU</th><th>Type</th><th>Change</th></tr></thead>
                <tbody>{stockData.movements.slice(0, 50).map(m => (
                  <tr key={m.movement_id}>
                    <td>{new Date(m.timestamp).toLocaleString()}</td><td>{m.product_name}</td><td><code>{m.sku}</code></td>
                    <td><span className={`badge badge-${m.movement_type==='purchase'?'success':m.movement_type==='sale'?'danger':'warning'}`}>{m.movement_type}</span></td>
                    <td className={m.change_qty>=0?'text-success':'text-danger'}>{m.change_qty>=0?'+':''}{m.change_qty}</td>
                  </tr>))}
                </tbody></table>
            )}
          </div>
        </>
      )}

      {activeTab === 'lowstock' && (
        <>
          <div className="stats-grid" style={{marginBottom:'2rem'}}>
            <div className="stat-card">
              <div className="stat-info"><h3>{lowStock.length}</h3><p>Items to Restock</p></div>
            </div>
            <div className="stat-card">
              <div className="stat-info"><h3>₹{Number(lowStock.reduce((s,i)=>s+i.estimated_cost, 0)).toLocaleString()}</h3><p>Est. Restock Cost</p></div>
            </div>
            <div className="stat-card">
              <div className="stat-info"><h3>{lowStock.reduce((s,i)=>s+i.suggest_qty, 0)}</h3><p>Total Units Needed</p></div>
            </div>
          </div>
          <div className="card">
            <h3 className="card-title">Low Inventory Details</h3>
            {lowStock.length === 0 ? <p className="text-muted">All products are well stocked.</p> : (
              <table className="table">
                <thead><tr><th>Product</th><th>Stock</th><th>Min</th><th>Suggested</th><th>Est. Cost</th></tr></thead>
                <tbody>{lowStock.map(p => (
                  <tr key={p.product_id}>
                    <td><div className="fw-medium">{p.name}</div><code style={{fontSize:'0.7rem'}}>{p.sku}</code></td>
                    <td><span className="badge badge-danger">{p.quantity}</span></td>
                    <td>{p.reorder_level}</td>
                    <td><strong>+{p.suggest_qty}</strong></td>
                    <td>₹{Number(p.estimated_cost).toLocaleString()}</td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
