const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const cron = require('node-cron');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3001;

// PostgreSQL Connection
const pool = new Pool({
  host: process.env.DB_HOST || 'database',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'iptvcrm',
  user: process.env.DB_USER || 'crmuser',
  password: process.env.DB_PASSWORD || 'crmpass'
});

app.use(cors());
app.use(express.json());

// Initialize Database
async function initDB() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS customers (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        whatsapp VARCHAR(50),
        email VARCHAR(255),
        device VARCHAR(100),
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS subscriptions (
        id SERIAL PRIMARY KEY,
        customer_id INTEGER REFERENCES customers(id) ON DELETE CASCADE,
        username VARCHAR(255) NOT NULL,
        password VARCHAR(255) NOT NULL,
        server_url VARCHAR(500),
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        price DECIMAL(10,2),
        status VARCHAR(50) DEFAULT 'active',
        reminder_sent BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    console.log('Database initialized');
  } catch (err) {
    console.error('Database init error:', err);
  }
}

// CRUD Customers
app.get('/api/customers', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT c.*, s.end_date, s.status as sub_status 
      FROM customers c 
      LEFT JOIN subscriptions s ON c.id = s.customer_id 
      ORDER BY c.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/customers', async (req, res) => {
  const { name, whatsapp, email, device, notes } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO customers (name, whatsapp, email, device, notes) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [name, whatsapp, email, device, notes]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/customers/:id', async (req, res) => {
  const { id } = req.params;
  const { name, whatsapp, email, device, notes } = req.body;
  try {
    const result = await pool.query(
      'UPDATE customers SET name=$1, whatsapp=$2, email=$3, device=$4, notes=$5 WHERE id=$6 RETURNING *',
      [name, whatsapp, email, device, notes, id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/customers/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM customers WHERE id=$1', [id]);
    res.json({ message: 'Customer deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Subscriptions
app.get('/api/subscriptions', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT s.*, c.name as customer_name, c.whatsapp, c.email 
      FROM subscriptions s 
      JOIN customers c ON s.customer_id = c.id 
      ORDER BY s.end_date ASC
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/subscriptions', async (req, res) => {
  const { customer_id, username, password, server_url, start_date, end_date, price, status } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO subscriptions (customer_id, username, password, server_url, start_date, end_date, price, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *',
      [customer_id, username, password, server_url, start_date, end_date, price, status]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/subscriptions/:id', async (req, res) => {
  const { id } = req.params;
  const { username, password, server_url, start_date, end_date, price, status } = req.body;
  try {
    const result = await pool.query(
      'UPDATE subscriptions SET username=$1, password=$2, server_url=$3, start_date=$4, end_date=$5, price=$6, status=$7 WHERE id=$8 RETURNING *',
      [username, password, server_url, start_date, end_date, price, status, id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Dashboard Stats
app.get('/api/stats', async (req, res) => {
  try {
    const totalCustomers = await pool.query('SELECT COUNT(*) FROM customers');
    const activeSubs = await pool.query("SELECT COUNT(*) FROM subscriptions WHERE status='active'");
    const expiringSoon = await pool.query(
      "SELECT COUNT(*) FROM subscriptions WHERE end_date <= CURRENT_DATE + INTERVAL '3 days' AND status='active'"
    );
    const monthlyRevenue = await pool.query(
      "SELECT COALESCE(SUM(price), 0) as revenue FROM subscriptions WHERE status='active'"
    );
    
    res.json({
      totalCustomers: parseInt(totalCustomers.rows[0].count),
      activeSubscriptions: parseInt(activeSubs.rows[0].count),
      expiringSoon: parseInt(expiringSoon.rows[0].count),
      monthlyRevenue: parseFloat(monthlyRevenue.rows[0].revenue)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get expiring subscriptions (for reminders)
app.get('/api/expiring', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT s.*, c.name as customer_name, c.whatsapp, c.email 
      FROM subscriptions s 
      JOIN customers c ON s.customer_id = c.id 
      WHERE s.end_date <= CURRENT_DATE + INTERVAL '2 days' 
      AND s.status = 'active' 
      AND s.reminder_sent = FALSE
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mark reminder as sent
app.post('/api/reminder-sent/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('UPDATE subscriptions SET reminder_sent=TRUE WHERE id=$1', [id]);
    res.json({ message: 'Reminder marked as sent' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Cron job: Check for expiring subscriptions (runs daily at 9 AM)
cron.schedule('0 9 * * *', async () => {
  console.log('Checking for expiring subscriptions...');
  try {
    const result = await pool.query(`
      SELECT s.*, c.name as customer_name, c.whatsapp, c.email 
      FROM subscriptions s 
      JOIN customers c ON s.customer_id = c.id 
      WHERE s.end_date <= CURRENT_DATE + INTERVAL '2 days' 
      AND s.status = 'active' 
      AND s.reminder_sent = FALSE
    `);
    
    console.log(`Found ${result.rows.length} expiring subscriptions`);
    
    // TODO: Send WhatsApp/Email reminders here
    // You'll need to integrate with WhatsApp Business API or Email service
    
  } catch (err) {
    console.error('Cron job error:', err);
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date() });
});

initDB().then(() => {
  app.listen(port, () => {
    console.log(`IPTV CRM API running on port ${port}`);
  });
});
