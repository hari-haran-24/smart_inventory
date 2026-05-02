import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FiHome, FiPackage, FiTruck, FiShoppingCart, FiBarChart2, FiUsers, FiLogOut, FiMenu, FiX, FiActivity } from 'react-icons/fi';
import { useState } from 'react';

export default function Sidebar() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = () => { logout(); navigate('/login'); };

  const links = [
    { to: '/', icon: <FiHome />, label: 'Dashboard' },
    { to: '/products', icon: <FiPackage />, label: 'Products' },
    { to: '/suppliers', icon: <FiTruck />, label: 'Suppliers' },
    { to: '/orders', icon: <FiShoppingCart />, label: 'Orders' },
    { to: '/reports', icon: <FiBarChart2 />, label: 'Reports' },
  ];
  if (isAdmin) {
    links.push({ to: '/users', icon: <FiUsers />, label: 'Users' });
    links.push({ to: '/audit-logs', icon: <FiActivity />, label: 'Audit Logs' });
  }

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        {!collapsed && <h2 className="sidebar-logo">📦 InvenTrack</h2>}
        <button className="sidebar-toggle" onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <FiMenu /> : <FiX />}
        </button>
      </div>
      <nav className="sidebar-nav">
        {links.map((link) => (
          <NavLink key={link.to} to={link.to} end={link.to === '/'}
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <span className="sidebar-icon">{link.icon}</span>
            {!collapsed && <span className="sidebar-label">{link.label}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-footer">
        {!collapsed && (
          <div className="sidebar-user">
            <div className="sidebar-avatar">{user?.username?.charAt(0).toUpperCase()}</div>
            <div>
              <p className="sidebar-username">{user?.username}</p>
              <p className="sidebar-role">{user?.role}</p>
            </div>
          </div>
        )}
        <button className="sidebar-logout" onClick={handleLogout}>
          <FiLogOut />{!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}
