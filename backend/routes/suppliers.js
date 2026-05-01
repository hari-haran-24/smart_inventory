const express = require('express');
const pool = require('../config/db');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/suppliers — List all suppliers
router.get('/', verifyToken, async (req, res) => {
  try {
    const { search } = req.query;
    let query = 'SELECT * FROM suppliers WHERE 1=1';
    const params = [];

    if (search) {
      query += ' AND (name LIKE ? OR contact_person LIKE ? OR email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY created_at DESC';
    const [suppliers] = await pool.query(query, params);
    res.json(suppliers);
  } catch (err) {
    console.error('Get suppliers error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/suppliers/:id — Get single supplier with products
router.get('/:id', verifyToken, async (req, res) => {
  try {
    const [suppliers] = await pool.query('SELECT * FROM suppliers WHERE supplier_id = ?', [req.params.id]);
    if (suppliers.length === 0) {
      return res.status(404).json({ message: 'Supplier not found.' });
    }

    // Also get products from this supplier
    const [products] = await pool.query(
      'SELECT product_id, name, sku, quantity FROM products WHERE supplier_id = ?',
      [req.params.id]
    );

    res.json({ ...suppliers[0], products });
  } catch (err) {
    console.error('Get supplier error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// POST /api/suppliers — Add new supplier
router.post('/', verifyToken, async (req, res) => {
  try {
    const { name, contact_person, email, phone, address, rating } = req.body;

    if (!name) {
      return res.status(400).json({ message: 'Supplier name is required.' });
    }

    const [result] = await pool.query(
      'INSERT INTO suppliers (name, contact_person, email, phone, address, rating) VALUES (?, ?, ?, ?, ?, ?)',
      [name, contact_person || null, email || null, phone || null, address || null, rating || 0]
    );

    res.status(201).json({ message: 'Supplier created successfully.', supplier_id: result.insertId });
  } catch (err) {
    console.error('Create supplier error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// PUT /api/suppliers/:id — Update supplier
router.put('/:id', verifyToken, async (req, res) => {
  try {
    const { name, contact_person, email, phone, address, rating } = req.body;
    const { id } = req.params;

    const [existing] = await pool.query('SELECT supplier_id FROM suppliers WHERE supplier_id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Supplier not found.' });
    }

    await pool.query(
      'UPDATE suppliers SET name = ?, contact_person = ?, email = ?, phone = ?, address = ?, rating = ? WHERE supplier_id = ?',
      [name, contact_person || null, email || null, phone || null, address || null, rating || 0, id]
    );

    res.json({ message: 'Supplier updated successfully.' });
  } catch (err) {
    console.error('Update supplier error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// DELETE /api/suppliers/:id — Delete supplier
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;

    // Set supplier_id to null for related products
    await pool.query('UPDATE products SET supplier_id = NULL WHERE supplier_id = ?', [id]);

    await pool.query('DELETE FROM suppliers WHERE supplier_id = ?', [id]);
    res.json({ message: 'Supplier deleted successfully.' });
  } catch (err) {
    console.error('Delete supplier error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router;
