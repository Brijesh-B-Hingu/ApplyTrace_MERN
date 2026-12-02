import { Link } from 'react-router-dom';
import { api, getErrorMessage } from '../api/client.js';
import { EmptyState, ErrorState, Spinner } from '../components/States.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useApi from '../hooks/useApi.js';
import { formatDate, formatDateTime, isOverdue, labelOf, INTERVIEW_TYPES, monthLabel } from '../utils/format.js';

export default function DashboardPage() {
  const { user } = useAuth();
  const notify = useToast();
  const { data, loading, error, reload } = useApi(() => api.get('/dashboard'), []);

  if (loading && !data) return <Spinner label="Loading your dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { totals, byStatus, byMonth, upcomingFollowUps, upcomingInterviews, upcomingReminders } = data;
  if (totals.total === 0) {
    return (
      <EmptyState title={`Welcome, ${user.name.split(' ')[0]}!`} message="You have no applications yet. Add your first one to see your stats here."
        action={<Link className="btn btn-primary" to="/applications/new">Add application</Link>} />
    );
  }

  const maxStatus = Math.max(1, ...Object.values(byStatus));
  const maxMonth = Math.max(1, ...byMonth.map((m) => m.count));

  async function completeReminder(id) {
    try {
      await api.patch(`/reminders/${id}`, { done: true });
      notify('Reminder marked as done');
      reload();
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>Dashboard</h1>
        <Link className="btn btn-primary" to="/applications/new">+ Add application</Link>
      </div>

      <section className="stats" aria-label="Key numbers">
        <div className="stat"><span className="stat-value">{totals.total}</span><span className="stat-label">Total tracked</span></div>
        <div className="stat"><span className="stat-value">{totals.applied}</span><span className="stat-label">Applied</span></div>
        <div className="stat"><span className="stat-value">{totals.interviewing}</span><span className="stat-label">In interview stage</span></div>
        <div className="stat stat-good"><span className="stat-value">{totals.offers}</span><span className="stat-label">Offers</span></div>
        <div className="stat"><span className="stat-value">{totals.responseRate}%</span><span className="stat-label">Response rate</span></div>
      </section>
      <p className="muted small">Response rate = applications that reached Assessment, Interview, Offer or Rejected, divided by applications that were sent (everything except Saved).</p>

      <div className="grid-2">
        <section className="card" aria-labelledby="by-status">
          <h2 id="by-status">Applications by status</h2>
          <ul className="bars">
            {user.stages.map((s) => (
              <li key={s.key}>
                <span className="bar-label">{s.label}</span>
                <span className="bar-track"><span className={`bar-fill fill-${s.key}`} style={{ width: `${(byStatus[s.key] / maxStatus) * 100}%` }} /></span>
                <span className="bar-count">{byStatus[s.key]}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card" aria-labelledby="by-month">
          <h2 id="by-month">Applications by month</h2>
          <div className="columns" role="img" aria-label={`Applications per month: ${byMonth.map((m) => `${monthLabel(m.month)} ${m.count}`).join(', ')}`}>
            {byMonth.map((m) => (
              <div className="column" key={m.month}>
                <span className="column-count">{m.count}</span>
                <span className="column-bar" style={{ height: `${(m.count / maxMonth) * 100}%` }} />
                <span className="column-label">{monthLabel(m.month)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card" aria-labelledby="up-interviews">
          <h2 id="up-interviews">Upcoming interviews</h2>
          {upcomingInterviews.length === 0 ? <p className="muted">No interviews scheduled.</p> : (
            <ul className="list">
              {upcomingInterviews.map((i) => (
                <li key={i._id}>
                  <Link to={`/applications/${i.application._id}`}><strong>{i.application.company}</strong> - {i.application.role}</Link>
                  <span className="muted">{formatDateTime(i.scheduledAt)} - {labelOf(INTERVIEW_TYPES, i.type)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card" aria-labelledby="up-followups">
          <h2 id="up-followups">Follow-ups &amp; reminders (next 14 days)</h2>
          {upcomingFollowUps.length + upcomingReminders.length === 0 ? <p className="muted">Nothing due. Nice!</p> : (
            <ul className="list">
              {upcomingFollowUps.map((a) => (
                <li key={a._id}>
                  <Link to={`/applications/${a._id}`}><strong>Follow up:</strong> {a.company} - {a.role}</Link>
                  <span className={isOverdue(a.nextFollowUpAt) ? 'overdue' : 'muted'}>{formatDate(a.nextFollowUpAt)}{isOverdue(a.nextFollowUpAt) && ' (overdue)'}</span>
                </li>
              ))}
              {upcomingReminders.map((r) => (
                <li key={r._id}>
                  <span>
                    <strong>{r.title}</strong>{' '}
                    <Link to={`/applications/${r.application._id}`} className="muted">({r.application.company})</Link>
                  </span>
                  <span className="row-end">
                    <span className={isOverdue(r.dueAt) ? 'overdue' : 'muted'}>{formatDate(r.dueAt)}</span>
                    <button className="btn btn-small" onClick={() => completeReminder(r._id)} aria-label={`Mark "${r.title}" as done`}>Done</button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
