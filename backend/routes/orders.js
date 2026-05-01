const express = require('express');
const pool = require('../config/db');
const { verifyToken } = require('../middleware/auth');
const router = express.Router();

router.get('/', verifyToken, async (req, res) => {
  try {
    const { status } = req.query;
    let query = `SELECT o.*, s.name as supplier_name, u.username as created_by_name,
      (SELECT GROUP_CONCAT(p.name SEPARATOR ', ') FROM order_items oi JOIN products p ON oi.product_id = p.product_id WHERE oi.order_id = o.order_id) as product_names
      FROM orders o LEFT JOIN suppliers s ON o.supplier_id = s.supplier_id
      LEFT JOIN users u ON o.created_by = u.user_id WHERE 1=1`;
    const params = [];
    if (status) { query += ' AND o.status = ?'; params.push(status); }
    query += ' ORDER BY o.order_date DESC';
    const [orders] = await pool.query(query, params);
    res.json(orders);
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

router.get('/:id', verifyToken, async (req, res) => {
  try {
    const [orders] = await pool.query(
      `SELECT o.*, s.name as supplier_name, u.username as created_by_name FROM orders o
       LEFT JOIN suppliers s ON o.supplier_id = s.supplier_id
       LEFT JOIN users u ON o.created_by = u.user_id WHERE o.order_id = ?`, [req.params.id]);
    if (orders.length === 0) return res.status(404).json({ message: 'Order not found.' });
    const [items] = await pool.query(
      `SELECT oi.*, p.name as product_name, p.sku FROM order_items oi
       LEFT JOIN products p ON oi.product_id = p.product_id WHERE oi.order_id = ?`, [req.params.id]);
    res.json({ ...orders[0], items });
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

router.post('/', verifyToken, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const { supplier_id, items } = req.body;
    if (!supplier_id || !items || items.length === 0)
      return res.status(400).json({ message: 'Supplier and at least one item are required.' });
    let total_amount = 0;
    for (const item of items) total_amount += (item.quantity || 0) * (item.unit_price || 0);
    const [orderResult] = await connection.query(
      'INSERT INTO orders (supplier_id, total_amount, created_by) VALUES (?, ?, ?)',
      [supplier_id, total_amount, req.user.user_id]);
    const order_id = orderResult.insertId;
    for (const item of items) {
      await connection.query(
        'INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
        [order_id, item.product_id, item.quantity, item.unit_price]);
    }
    await connection.commit();
    res.status(201).json({ message: 'Order created successfully.', order_id });
  } catch (err) { await connection.rollback(); res.status(500).json({ message: 'Server error.' }); }
  finally { connection.release(); }
});

router.patch('/:id/complete', verifyToken, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const { id } = req.params;
    const [orders] = await connection.query('SELECT * FROM orders WHERE order_id = ?', [id]);
    if (orders.length === 0) return res.status(404).json({ message: 'Order not found.' });
    if (orders[0].status !== 'pending') return res.status(400).json({ message: `Order is already ${orders[0].status}.` });
    const [items] = await connection.query('SELECT * FROM order_items WHERE order_id = ?', [id]);
    for (const item of items) {
      await connection.query('UPDATE products SET quantity = quantity + ? WHERE product_id = ?', [item.quantity, item.product_id]);
      await connection.query(
        'INSERT INTO stock_movements (product_id, change_qty, movement_type, reference_id) VALUES (?, ?, ?, ?)',
        [item.product_id, item.quantity, 'purchase', id]);
    }
    await connection.query('UPDATE orders SET status = ? WHERE order_id = ?', ['completed', id]);
    await connection.commit();
    res.json({ message: 'Order completed. Stock updated successfully.' });
  } catch (err) { await connection.rollback(); res.status(500).json({ message: 'Server error.' }); }
  finally { connection.release(); }
});

router.patch('/:id/cancel', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const [orders] = await pool.query('SELECT * FROM orders WHERE order_id = ?', [id]);
    if (orders.length === 0) return res.status(404).json({ message: 'Order not found.' });
    if (orders[0].status !== 'pending') return res.status(400).json({ message: `Order is already ${orders[0].status}.` });
    await pool.query('UPDATE orders SET status = ? WHERE order_id = ?', ['cancelled', id]);
    res.json({ message: 'Order cancelled successfully.' });
  } catch (err) { res.status(500).json({ message: 'Server error.' }); }
});

router.post('/auto-reorder', verifyToken, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [lowStock] = await connection.query(`
      SELECT p.product_id, p.name, p.reorder_level, p.quantity, p.supplier_id, p.unit_price
      FROM products p
      WHERE p.quantity <= p.reorder_level AND p.supplier_id IS NOT NULL
    `);
    
    if (lowStock.length === 0) {
      await connection.release();
      return res.json({ message: 'No products require reordering.', count: 0 });
    }

    const bySupplier = {};
    for (const p of lowStock) {
      if (!bySupplier[p.supplier_id]) bySupplier[p.supplier_id] = [];
      bySupplier[p.supplier_id].push({
        product_id: p.product_id,
        quantity: Math.max(10, (p.reorder_level * 2) - p.quantity),
        unit_price: p.unit_price
      });
    }

    let ordersCreated = 0;
    for (const [supplier_id, items] of Object.entries(bySupplier)) {
      let total = items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);
      const [orderResult] = await connection.query(
        'INSERT INTO orders (supplier_id, total_amount, created_by) VALUES (?, ?, ?)',
        [supplier_id, total, req.user.user_id]
      );
      for (const item of items) {
        await connection.query(
          'INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
          [orderResult.insertId, item.product_id, item.quantity, item.unit_price]
        );
      }
      ordersCreated++;
    }

    await connection.query(
      'INSERT INTO audit_logs (user_id, user_name, action, details) VALUES (?, ?, ?, ?)',
      [req.user.user_id, req.user.username, 'Auto-Reorder', `Automatically generated ${ordersCreated} purchase orders for low stock items.`]
    );

    await connection.commit();
    res.json({ message: `Successfully generated ${ordersCreated} purchase orders.`, count: ordersCreated });
  } catch (err) {
    await connection.rollback();
    res.status(500).json({ message: 'Server error during auto-reorder.' });
  } finally {
    connection.release();
  }
});

module.exports = router;
