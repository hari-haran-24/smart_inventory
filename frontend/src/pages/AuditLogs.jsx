import { useEffect, useState } from 'react';
import API from '../utils/api';
import { FiActivity } from 'react-icons/fi';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    API.get('/reports/audit-logs')
      .then(res => setLogs(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>System Audit Logs</h1><p>Security and activity tracking (Admin Only)</p></div>
      </div>
      
      {loading ? <div className="page-loader">Loading...</div> : (
        <div className="card">
          <table className="table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>User</th>
                <th>Action</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? <tr><td colSpan="4" className="text-center text-muted">No logs found.</td></tr> :
                logs.map(log => (
                  <tr key={log.log_id}>
                    <td>{new Date(log.created_at).toLocaleString()}</td>
                    <td><strong>{log.user_name}</strong></td>
                    <td><span className="badge badge-primary"><FiActivity style={{marginRight: 4}}/>{log.action}</span></td>
                    <td>{log.details}</td>
                  </tr>
                ))
              }
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
