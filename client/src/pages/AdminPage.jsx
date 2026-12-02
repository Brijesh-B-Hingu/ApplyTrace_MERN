import { api } from '../api/client.js';
import { ErrorState, Spinner } from '../components/States.jsx';
import useApi from '../hooks/useApi.js';
import { formatDate } from '../utils/format.js';

// Admin-only. Shows totals only - admins cannot read other users' applications.
export default function AdminPage() {
  const { data, loading, error, reload } = useApi(() => api.get('/admin/overview'), []);
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <>
      <div className="page-head"><h1>Admin overview</h1></div>
      <section className="stats">
        <div className="stat"><span className="stat-value">{data.totals.users}</span><span className="stat-label">Users</span></div>
        <div className="stat"><span className="stat-value">{data.totals.applications}</span><span className="stat-label">Applications (all users)</span></div>
        <div className="stat"><span className="stat-value">{data.totals.interviews}</span><span className="stat-label">Interview rounds</span></div>
      </section>
      <section className="card">
        <h2>Newest accounts</h2>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th></tr></thead>
            <tbody>
              {data.recentUsers.map((u) => (
                <tr key={u._id}><td>{u.name}</td><td>{u.email}</td><td>{u.role}</td><td>{formatDate(u.createdAt)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
