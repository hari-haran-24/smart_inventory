const express = require('express');
const pool = require('../config/db');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/products — List all products (with search & filter)
router.get('/', verifyToken, async (req, res) => {
  try {
    const { search, category } = req.query;
    let query = `
      SELECT p.*, s.name as supplier_name 
      FROM products p 
      LEFT JOIN suppliers s ON p.supplier_id = s.supplier_id
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      query += ' AND (p.name LIKE ? OR p.sku LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    if (category) {
      query += ' AND p.category = ?';
      params.push(category);
    }

    query += ' ORDER BY p.updated_at DESC';

    const [products] = await pool.query(query, params);
    res.json(products);
  } catch (err) {
    console.error('Get products error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/products/categories — Get unique categories
router.get('/categories', verifyToken, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT DISTINCT category FROM products WHERE category IS NOT NULL ORDER BY category');
    res.json(rows.map(r => r.category));
  } catch (err) {
    console.error('Get categories error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/products/low-stock — Get products at or below reorder level (<=15)
router.get('/low-stock', verifyToken, async (req, res) => {
  try {
    const [products] = await pool.query(
      `SELECT p.*, s.name as supplier_name,
       CASE 
         WHEN p.quantity <= p.stop_limit THEN 'critical'
         WHEN p.quantity <= p.reorder_level THEN 'warning'
         ELSE 'ok'
       END as stock_status
       FROM products p 
       LEFT JOIN suppliers s ON p.supplier_id = s.supplier_id 
       WHERE p.quantity <= p.reorder_level 
       ORDER BY p.quantity ASC`
    );
    res.json(products);
  } catch (err) {
    console.error('Get low-stock error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/products/:id — Get single product
router.get('/:id', verifyToken, async (req, res) => {
  try {
    const [products] = await pool.query(
      `SELECT p.*, s.name as supplier_name 
       FROM products p 
       LEFT JOIN suppliers s ON p.supplier_id = s.supplier_id 
       WHERE p.product_id = ?`,
      [req.params.id]
    );
    if (products.length === 0) {
      return res.status(404).json({ message: 'Product not found.' });
    }
    res.json(products[0]);
  } catch (err) {
    console.error('Get product error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// POST /api/products — Add new product
router.post('/', verifyToken, async (req, res) => {
  try {
    const { name, sku, category, quantity, unit_price, reorder_level, stop_limit, supplier_id } = req.body;

    if (!name || !sku) {
      return res.status(400).json({ message: 'Product name and SKU are required.' });
    }

    const [existing] = await pool.query('SELECT product_id FROM products WHERE sku = ?', [sku]);
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Product with this SKU already exists.' });
    }

    const [result] = await pool.query(
      'INSERT INTO products (name, sku, category, quantity, unit_price, reorder_level, stop_limit, supplier_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [name, sku, category || null, quantity || 0, unit_price || 0, reorder_level || 15, stop_limit || 5, supplier_id || null]
    );

    // Log initial stock movement if quantity > 0
    if (quantity && quantity > 0) {
      await pool.query(
        'INSERT INTO stock_movements (product_id, change_qty, movement_type) VALUES (?, ?, ?)',
        [result.insertId, quantity, 'adjustment']
      );
    }

    res.status(201).json({ message: 'Product created successfully.', product_id: result.insertId });
  } catch (err) {
    console.error('Create product error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// PUT /api/products/:id — Update product
router.put('/:id', verifyToken, async (req, res) => {
  try {
    const { name, sku, category, quantity, unit_price, reorder_level, stop_limit, supplier_id } = req.body;
    const { id } = req.params;

    // Get current product for stock movement tracking
    const [current] = await pool.query('SELECT * FROM products WHERE product_id = ?', [id]);
    if (current.length === 0) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    await pool.query(
      'UPDATE products SET name = ?, sku = ?, category = ?, quantity = ?, unit_price = ?, reorder_level = ?, stop_limit = ?, supplier_id = ? WHERE product_id = ?',
      [name, sku, category || null, quantity || 0, unit_price || 0, reorder_level || 15, stop_limit || 5, supplier_id || null, id]
    );

    // Log stock adjustment if quantity changed
    const oldQty = current[0].quantity;
    const newQty = quantity || 0;
    if (oldQty !== newQty) {
      await pool.query(
        'INSERT INTO stock_movements (product_id, change_qty, movement_type) VALUES (?, ?, ?)',
        [id, newQty - oldQty, 'adjustment']
      );
    }

    res.json({ message: 'Product updated successfully.' });
  } catch (err) {
    console.error('Update product error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// DELETE /api/products/:id — Delete product
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    // Delete related stock movements first
    await pool.query('DELETE FROM stock_movements WHERE product_id = ?', [id]);
    // Delete related order items
    await pool.query('DELETE FROM order_items WHERE product_id = ?', [id]);
    await pool.query('DELETE FROM products WHERE product_id = ?', [id]);
    res.json({ message: 'Product deleted successfully.' });
  } catch (err) {
    console.error('Delete product error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// POST /api/products/:id/sell — Simulate a sale and deduct stock
router.post('/:id/sell', verifyToken, async (req, res) => {
  try {
    const { quantity } = req.body;
    const { id } = req.params;

    if (!quantity || quantity <= 0) {
      return res.status(400).json({ message: 'Invalid quantity.' });
    }

    const [current] = await pool.query('SELECT quantity FROM products WHERE product_id = ?', [id]);
    if (current.length === 0) return res.status(404).json({ message: 'Product not found.' });

    if (current[0].quantity < quantity) {
      return res.status(400).json({ message: 'Insufficient stock to complete sale.' });
    }

    await pool.query('UPDATE products SET quantity = quantity - ? WHERE product_id = ?', [quantity, id]);
    
    await pool.query(
      'INSERT INTO stock_movements (product_id, change_qty, movement_type) VALUES (?, ?, ?)',
      [id, -quantity, 'sale']
    );

    res.json({ message: 'Sale recorded. Stock updated successfully.' });
  } catch (err) {
    console.error('Sell product error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router;
