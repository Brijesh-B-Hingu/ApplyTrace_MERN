import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getErrorMessage } from '../api/client.js';
import { EmptyState, ErrorState, Spinner } from '../components/States.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useApi from '../hooks/useApi.js';
import { formatDate, isOverdue } from '../utils/format.js';

// Kanban board: drag a card to another column (or use the dropdown on the card).
// The change is shown instantly, saved with PATCH /status, and rolled back if saving fails.
export default function BoardPage() {
  const { user } = useAuth();
  const notify = useToast();
  const { data, loading, error, reload, setData } = useApi(
    () => api.get('/applications', { params: { archived: 'false', limit: 100, sort: '-updatedAt' } }), []);
  const [overColumn, setOverColumn] = useState(null);

  if (loading && !data) return <Spinner label="Loading your board..." />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const apps = data.data;
  if (apps.length === 0) {
    return <EmptyState title="Your board is empty" message="Add an application and it will appear in the Saved or Applied column."
      action={<Link className="btn btn-primary" to="/applications/new">Add application</Link>} />;
  }

  async function move(app, status) {
    if (app.status === status) return;
    const previous = data;
    setData({ ...data, data: apps.map((a) => (a._id === app._id ? { ...a, status } : a)) }); // optimistic update
    try {
      await api.patch(`/applications/${app._id}/status`, { status });
      const label = user.stages.find((s) => s.key === status)?.label;
      notify(`${app.company} moved to ${label}`);
    } catch (err) {
      setData(previous); // roll back
      notify(getErrorMessage(err), 'error');
    }
  }

  function handleDrop(e, status) {
    e.preventDefault();
    setOverColumn(null);
    const app = apps.find((a) => a._id === e.dataTransfer.getData('text/plain'));
    if (app) move(app, status);
  }

  return (
    <>
      <div className="page-head">
        <h1>Pipeline board</h1>
        <Link className="btn btn-primary" to="/applications/new">+ Add application</Link>
      </div>
      <p className="muted small">Drag cards between columns, or use the dropdown on each card. Showing up to 100 active applications; archived ones are hidden.</p>
      <div className="board">
        {user.stages.map((stage) => {
          const cards = apps.filter((a) => a.status === stage.key);
          return (
            <section key={stage.key} className={`column-box ${overColumn === stage.key ? 'drop-target' : ''}`} aria-label={`${stage.label} column`}
              onDragOver={(e) => { e.preventDefault(); setOverColumn(stage.key); }}
              onDragLeave={() => setOverColumn((c) => (c === stage.key ? null : c))}
              onDrop={(e) => handleDrop(e, stage.key)}>
              <h2><span className={`dot fill-${stage.key}`} /> {stage.label} <span className="count">{cards.length}</span></h2>
              {cards.map((app) => (
                <article key={app._id} className="kcard" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', app._id)}>
                  <Link to={`/applications/${app._id}`}><strong>{app.company}</strong></Link>
                  {app.isDemo && <span className="tag">Demo</span>}
                  <div className="muted small">{app.role}</div>
                  {app.nextFollowUpAt && !['rejected', 'withdrawn'].includes(app.status) && (
                    <div className={`small ${isOverdue(app.nextFollowUpAt) ? 'overdue' : 'muted'}`}>Follow-up: {formatDate(app.nextFollowUpAt)}</div>
                  )}
                  <label className="visually-hidden" htmlFor={`move-${app._id}`}>Move {app.company} to another stage</label>
                  <select id={`move-${app._id}`} value={app.status} onChange={(e) => move(app, e.target.value)}>
                    {user.stages.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </select>
                </article>
              ))}
              {cards.length === 0 && <p className="muted small empty-col">Drop here</p>}
            </section>
          );
        })}
      </div>
    </>
  );
}
