const express = require('express');
const pool = require('../config/db');
const { verifyToken, isAdmin } = require('../middleware/auth');
const router = express.Router();

// GET /api/reports/dashboard — Aggregated stats
router.get('/dashboard', verifyToken, async (req, res) => {
  try {
    const [totalProducts] = await pool.query('SELECT COUNT(*) as count FROM products');
    const [totalSuppliers] = await pool.query('SELECT COUNT(*) as count FROM suppliers');
    const [totalOrders] = await pool.query('SELECT COUNT(*) as count FROM orders');
    const [pendingOrders] = await pool.query("SELECT COUNT(*) as count FROM orders WHERE status = 'pending'");
    const [lowStock] = await pool.query('SELECT COUNT(*) as count FROM products WHERE quantity <= reorder_level');
    const [criticalStock] = await pool.query('SELECT COUNT(*) as count FROM products WHERE quantity <= stop_limit');
    const [totalValue] = await pool.query('SELECT COALESCE(SUM(quantity * unit_price), 0) as value FROM products');
    const [recentOrders] = await pool.query(
      `SELECT o.order_id, o.total_amount, o.status, o.order_date, s.name as supplier_name
       FROM orders o LEFT JOIN suppliers s ON o.supplier_id = s.supplier_id
       ORDER BY o.order_date DESC LIMIT 5`);
    const [lowStockProducts] = await pool.query(
      `SELECT product_id, name, sku, quantity, reorder_level, stop_limit,
       CASE 
         WHEN quantity <= stop_limit THEN 'critical'
         WHEN quantity <= reorder_level THEN 'warning'
         ELSE 'ok'
       END as stock_status
       FROM products
       WHERE quantity <= reorder_level ORDER BY quantity ASC LIMIT 10`);
    res.json({
      totalProducts: totalProducts[0].count,
      totalSuppliers: totalSuppliers[0].count,
      totalOrders: totalOrders[0].count,
      pendingOrders: pendingOrders[0].count,
      lowStockCount: lowStock[0].count,
      criticalStockCount: criticalStock[0].count,
      totalInventoryValue: totalValue[0].value,
      recentOrders, lowStockProducts
    });
  } catch (err) { console.error(err); res.status(500).json({ message: 'Server error.' }); }
});

// GET /api/reports/stock-movement — Stock movements over time
router.get('/stock-movement', verifyToken, async (req, res) => {
  try {
    const { interval = '30 DAY' } = req.query;
    const [movements] = await pool.query(
      `SELECT sm.*, p.name as product_name, p.sku
       FROM stock_movements sm LEFT JOIN products p ON sm.product_id = p.product_id
       WHERE sm.timestamp >= DATE_SUB(NOW(), INTERVAL ${interval})
       ORDER BY sm.timestamp DESC`);
    const format = interval.includes('HOUR') ? '%H:00' : '%Y-%m-%d';
    const [dailySummary] = await pool.query(
      `SELECT DATE_FORMAT(timestamp, '${format}') as date,
       CAST(SUM(CASE WHEN movement_type = 'purchase' THEN ABS(change_qty) ELSE 0 END) AS DOUBLE) as stock_in,
       CAST(SUM(CASE WHEN movement_type = 'sale' THEN ABS(change_qty) ELSE 0 END) AS DOUBLE) as stock_out
       FROM stock_movements WHERE timestamp >= DATE_SUB(NOW(), INTERVAL ${interval})
       GROUP BY date ORDER BY date`);
    res.json({ movements, dailySummary });
  } catch (err) { console.error(err); res.status(500).json({ message: 'Server error.' }); }
});

// GET /api/reports/low-inventory
router.get('/low-inventory', verifyToken, async (req, res) => {
  try {
    const [products] = await pool.query(
      `SELECT p.*, s.name as supplier_name,
       (p.reorder_level * 2 - p.quantity) as suggest_qty,
       ((p.reorder_level * 2 - p.quantity) * p.unit_price) as estimated_cost
       FROM products p
       LEFT JOIN suppliers s ON p.supplier_id = s.supplier_id
       WHERE p.quantity <= p.reorder_level`);
    res.json(products);
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

// GET /api/reports/sales — Order/sales summary
router.get('/sales', verifyToken, async (req, res) => {
  try {
    const { interval = '30 DAY' } = req.query;
    const format = interval.includes('HOUR') ? '%H:%i' : '%Y-%m-%d';
    const [summary] = await pool.query(
      `SELECT DATE_FORMAT(sm.timestamp, '${format}') as date, 
       CAST(SUM(ABS(sm.change_qty) * p.unit_price) AS DOUBLE) as total_amount,
       COUNT(*) as order_count
       FROM stock_movements sm
       JOIN products p ON sm.product_id = p.product_id
       WHERE sm.movement_type = 'sale' AND sm.timestamp >= DATE_SUB(NOW(), INTERVAL ${interval})
       GROUP BY date ORDER BY date`);
    const [bySupplier] = await pool.query(
      `SELECT s.name as supplier_name, COUNT(o.order_id) as order_count,
       SUM(o.total_amount) as total_amount
       FROM orders o LEFT JOIN suppliers s ON o.supplier_id = s.supplier_id
       WHERE o.order_date >= DATE_SUB(NOW(), INTERVAL ${interval})
       GROUP BY o.supplier_id, s.name ORDER BY total_amount DESC`);
    const [byCategory] = await pool.query(
      `SELECT COALESCE(p.category, 'Uncategorized') as category, 
              CAST(SUM(ABS(sm.change_qty) * p.unit_price) AS DOUBLE) as total_value,
              CAST(SUM(ABS(sm.change_qty)) AS DOUBLE) as total_qty
       FROM stock_movements sm
       LEFT JOIN products p ON sm.product_id = p.product_id
       WHERE sm.movement_type = 'sale' AND sm.timestamp >= DATE_SUB(NOW(), INTERVAL ${interval})
       GROUP BY p.category ORDER BY total_value DESC`);
    const [topProducts] = await pool.query(
      `SELECT p.name, p.sku, CAST(SUM(ABS(sm.change_qty)) AS DOUBLE) as total_qty,
              CAST(SUM(ABS(sm.change_qty) * p.unit_price) AS DOUBLE) as total_revenue
       FROM stock_movements sm
       LEFT JOIN products p ON sm.product_id = p.product_id
       WHERE sm.movement_type = 'sale' AND sm.timestamp >= DATE_SUB(NOW(), INTERVAL ${interval})
       GROUP BY p.product_id ORDER BY total_qty DESC LIMIT 5`);
    const [stats] = await pool.query(
      `SELECT CAST(SUM(ABS(change_qty)) AS DOUBLE) as total_units,
              COUNT(DISTINCT movement_id) as total_sales_count
       FROM stock_movements 
       WHERE movement_type = 'sale' AND timestamp >= DATE_SUB(NOW(), INTERVAL ${interval})`);
    
    // Predictive: How many hours of stock left?
    const [predictive] = await pool.query(
      `SELECT p.name, p.quantity, 
              (SELECT ABS(SUM(change_qty)) / 24 FROM stock_movements 
               WHERE product_id = p.product_id AND movement_type = 'sale' 
               AND timestamp >= DATE_SUB(NOW(), INTERVAL 24 HOUR)) as hourly_rate
       FROM products p WHERE p.quantity > 0`);
    
    const stockOutRisk = predictive
      .map(p => ({ 
        name: p.name, 
        hoursLeft: p.hourly_rate > 0 ? Math.floor(p.quantity / p.hourly_rate) : 999 
      }))
      .filter(p => p.hoursLeft < 48)
      .sort((a,b) => a.hoursLeft - b.hoursLeft);

    res.json({ summary, bySupplier, byCategory, topProducts, stats: stats[0], stockOutRisk });
  } catch (err) { console.error(err); res.status(500).json({ message: 'Server error.' }); }
});

// GET /api/reports/product-history/:id — Inventory level history for a specific product
router.get('/product-history/:id', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { interval = '30 DAY' } = req.query;
    
    // Get current stock
    const [product] = await pool.query('SELECT quantity, name FROM products WHERE product_id = ?', [id]);
    if (product.length === 0) return res.status(404).json({ message: 'Product not found.' });

    // Get movements
    const [movements] = await pool.query(
      `SELECT change_qty, timestamp FROM stock_movements 
       WHERE product_id = ? AND timestamp >= DATE_SUB(NOW(), INTERVAL ${interval})
       ORDER BY timestamp DESC`, [id]);

    let current = product[0].quantity;
    const history = [{ date: new Date().toISOString(), stock: current }];

    movements.forEach(m => {
      current -= m.change_qty; // Reverse the movement to go back in time
      history.push({ date: m.timestamp, stock: current });
    });

    res.json({ name: product[0].name, history: history.reverse() });
  } catch (err) { console.error(err); res.status(500).json({ message: 'Server error.' }); }
});

// GET /api/reports/audit-logs
router.get('/audit-logs', verifyToken, isAdmin, async (req, res) => {
  try {
    const [logs] = await pool.query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100');
    res.json(logs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
