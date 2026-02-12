import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { format, differenceInDays } from 'date-fns';
import './App.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

function App() {
  const [customers, setCustomers] = useState([]);
  const [stats, setStats] = useState({});
  const [showForm, setShowForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [customersRes, statsRes] = await Promise.all([
        axios.get(`${API_URL}/customers`),
        axios.get(`${API_URL}/stats`)
      ]);
      setCustomers(customersRes.data);
      setStats(statsRes.data);
    } catch (err) {
      console.error('Error fetching data:', err);
    }
  };

  const getDaysUntilExpiry = (endDate) => {
    if (!endDate) return null;
    return differenceInDays(new Date(endDate), new Date());
  };

  const getExpiryClass = (days) => {
    if (days === null) return '';
    if (days < 0) return 'expired';
    if (days <= 3) return 'urgent';
    if (days <= 7) return 'warning';
    return 'active';
  };

  return (
    <div className="app">
      <header>
        <h1>🎬 IPTV CRM</h1>
        <nav>
          <button 
            className={activeTab === 'dashboard' ? 'active' : ''} 
            onClick={() => setActiveTab('dashboard')}
          >
            Dashboard
          </button>
          <button 
            className={activeTab === 'customers' ? 'active' : ''} 
            onClick={() => setActiveTab('customers')}
          >
            Kunden
          </button>
          <button 
            className={activeTab === 'expiring' ? 'active' : ''} 
            onClick={() => setActiveTab('expiring')}
          >
            Läuft aus
          </button>
        </nav>
      </header>

      <main>
        {activeTab === 'dashboard' && (
          <Dashboard stats={stats} customers={customers} getDaysUntilExpiry={getDaysUntilExpiry} />
        )}
        {activeTab === 'customers' && (
          <CustomersList 
            customers={customers} 
            onRefresh={fetchData}
            getDaysUntilExpiry={getDaysUntilExpiry}
            getExpiryClass={getExpiryClass}
          />
        )}
        {activeTab === 'expiring' && (
          <ExpiringList 
            customers={customers} 
            getDaysUntilExpiry={getDaysUntilExpiry}
            getExpiryClass={getExpiryClass}
          />
        )}
      </main>
    </div>
  );
}

function Dashboard({ stats, customers, getDaysUntilExpiry }) {
  const expiringCustomers = customers.filter(c => {
    const days = getDaysUntilExpiry(c.end_date);
    return days !== null && days <= 7;
  });

  return (
    <div className="dashboard">
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-value">{stats.totalCustomers || 0}</span>
          <span className="stat-label">Gesamtkunden</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{stats.activeSubscriptions || 0}</span>
          <span className="stat-label">Aktive Abos</span>
        </div>
        <div className="stat-card urgent">
          <span className="stat-value">{stats.expiringSoon || 0}</span>
          <span className="stat-label">Läuft bald aus</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{stats.monthlyRevenue?.toFixed(2) || '0.00'}€</span>
          <span className="stat-label">Monatlicher Umsatz</span>
        </div>
      </div>

      {expiringCustomers.length > 0 && (
        <div className="alert-section">
          <h3>⚠️ Demnächst fällig</h3>
          <div className="expiring-list">
            {expiringCustomers.slice(0, 5).map(customer => {
              const days = getDaysUntilExpiry(customer.end_date);
              return (
                <div key={customer.id} className={`expiring-item ${days <= 0 ? 'expired' : days <= 3 ? 'urgent' : 'warning'}`}>
                  <span className="customer-name">{customer.name}</span>
                  <span className="days-left">
                    {days < 0 ? 'Abgelaufen!' : days === 0 ? 'Heute!' : `Noch ${days} Tage`}
                  </span>
                  <span className="device">{customer.device || '-'}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function CustomersList({ customers, onRefresh, getDaysUntilExpiry, getExpiryClass }) {
  const [showForm, setShowForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);

  const handleDelete = async (id) => {
    if (!confirm('Kunde wirklich löschen?')) return;
    try {
      await axios.delete(`${API_URL}/customers/${id}`);
      onRefresh();
    } catch (err) {
      alert('Fehler beim Löschen');
    }
  };

  return (
    <div className="customers-list">
      <div className="section-header">
        <h2>Alle Kunden</h2>
        <button className="btn-primary" onClick={() => { setEditingCustomer(null); setShowForm(true); }}>
          + Neuer Kunde
        </button>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Gerät</th>
              <th>WhatsApp</th>
              <th>Ablaufdatum</th>
              <th>Status</th>
              <th>Aktionen</th>
            </tr>
          </thead>
          <tbody>
            {customers.map(customer => {
              const days = getDaysUntilExpiry(customer.end_date);
              const statusClass = getExpiryClass(days);
              
              return (
                <tr key={customer.id} className={statusClass}>
                  <td>{customer.name}</td>
                  <td>{customer.device || '-'}</td>
                  <td>{customer.whatsapp || '-'}</td>
                  <td>
                    {customer.end_date ? (
                      <span>
                        {format(new Date(customer.end_date), 'dd.MM.yyyy')}
                        {days !== null && (
                          <span className="days-badge">
                            {days < 0 ? 'Abgelaufen' : `${days} Tage`}
                          </span>
                        )}
                      </span>
                    ) : '-'}
                  </td>
                  <td><span className={`status-badge ${customer.sub_status || 'none'}`}>{customer.sub_status || 'Kein Abo'}</span></td>
                  <td>
                    <button onClick={() => { setEditingCustomer(customer); setShowForm(true); }}>Bearbeiten</button>
                    <button onClick={() => handleDelete(customer.id)} className="btn-danger">Löschen</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showForm && (
        <CustomerForm 
          customer={editingCustomer} 
          onClose={() => setShowForm(false)} 
          onSave={onRefresh}
        />
      )}
    </div>
  );
}

function ExpiringList({ customers, getDaysUntilExpiry, getExpiryClass }) {
  const expiring = customers.filter(c => {
    const days = getDaysUntilExpiry(c.end_date);
    return days !== null && days <= 7;
  }).sort((a, b) => new Date(a.end_date) - new Date(b.end_date));

  return (
    <div className="expiring-list-full">
      <h2>Abos die auslaufen (nächste 7 Tage)</h2>
      {expiring.length === 0 ? (
        <p className="no-data">Keine Abos laufen bald aus! 🎉</p>
      ) : (
        <div className="expiring-cards">
          {expiring.map(customer => {
            const days = getDaysUntilExpiry(customer.end_date);
            return (
              <div key={customer.id} className={`expiring-card ${getExpiryClass(days)}`}>
                <div className="card-header">
                  <h3>{customer.name}</h3>
                  <span className="days-tag">{days < 0 ? 'ABGELAUFEN' : days === 0 ? 'HEUTE' : `${days} Tage`}</span>
                </div>
                <div className="card-body">
                  <p>📱 {customer.device || 'Kein Gerät'}</p>
                  <p>📱 WhatsApp: {customer.whatsapp || '-'}</p>
                  <p>📧 {customer.email || '-'}</p>
                  <p>📅 Ablauf: {format(new Date(customer.end_date), 'dd.MM.yyyy')}</p>
                </div>
                <div className="card-actions">
                  <button className="btn-whatsapp">onClick={() => alert('WhatsApp Integration kommt!')}>
                    📱 WhatsApp schreiben
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CustomerForm({ customer, onClose, onSave }) {
  const [formData, setFormData] = useState(customer || {
    name: '',
    whatsapp: '',
    email: '',
    device: '',
    notes: ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (customer) {
        await axios.put(`${API_URL}/customers/${customer.id}`, formData);
      } else {
        await axios.post(`${API_URL}/customers`, formData);
      }
      onSave();
      onClose();
    } catch (err) {
      alert('Fehler beim Speichern');
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <h3>{customer ? 'Kunde bearbeiten' : 'Neuer Kunde'}</h3>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Name *</label>
            <input 
              type="text" 
              required
              value={formData.name} 
              onChange={e => setFormData({...formData, name: e.target.value})}
            />
          </div>
          
          <div className="form-group">
            <label>WhatsApp</label>
            <input 
              type="text" 
              value={formData.whatsapp} 
              onChange={e => setFormData({...formData, whatsapp: e.target.value})}
              placeholder="+49..."
            />
          </div>
          
          <div className="form-group">
            <label>E-Mail</label>
            <input 
              type="email" 
              value={formData.email} 
              onChange={e => setFormData({...formData, email: e.target.value})}
            />
          </div>
          
          <div className="form-group">
            <label>Gerät</label>
            <select value={formData.device} onChange={e => setFormData({...formData, device: e.target.value})}>
              <option value="">-- Wählen --</option>
              <option value="Fire Stick">Fire Stick</option>
              <option value="Android TV">Android TV</option>
              <option value="Samsung Smart TV">Samsung Smart TV</option>
              <option value="LG Smart TV">LG Smart TV</option>
              <option value="MAG Box">MAG Box</option>
              <option value="PC/Mac">PC/Mac</option>
              <option value="Handy">Handy</option>
              <option value="Anderes">Anderes</option>
            </select>
          </div>
          
          <div className="form-group">
            <label>Notizen</label>
            <textarea 
              value={formData.notes} 
              onChange={e => setFormData({...formData, notes: e.target.value})}
              rows="3"
            />
          </div>
          
          <div className="form-actions">
            <button type="button" onClick={onClose}>Abbrechen</button>
            <button type="submit" className="btn-primary">Speichern</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default App;
