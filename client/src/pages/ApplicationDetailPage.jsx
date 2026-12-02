import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, getErrorMessage, getFieldErrors } from '../api/client.js';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import InterviewForm from '../components/InterviewForm.jsx';
import { ErrorState, Spinner } from '../components/States.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useApi from '../hooks/useApi.js';
import {
  INTERVIEW_TYPES, OUTCOMES, WORK_MODES, formatDate, formatDateTime, formatSalary, isOverdue, labelOf, toDateInput,
} from '../utils/format.js';

export default function ApplicationDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const notify = useToast();
  const { data, loading, error, reload } = useApi(() => api.get(`/applications/${id}`), [id]);
  const [confirm, setConfirm] = useState(null); // { kind: 'application' | 'interview' | 'reminder', id, label }
  const [busy, setBusy] = useState(false);
  const [reminder, setReminder] = useState({ title: '', dueAt: toDateInput(new Date(Date.now() + 3 * 86400000)) });
  const [reminderErrors, setReminderErrors] = useState({});

  if (loading && !data) return <Spinner label="Loading application..." />;
  if (error) return <ErrorState title="Could not load this application" message={error} onRetry={reload} />;

  const { application: app, interviews, reminders } = data;

  // Runs an API call, shows a message and refreshes the page data.
  async function run(action, successMessage) {
    try {
      await action();
      notify(successMessage);
      reload();
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  }

  async function confirmDelete() {
    setBusy(true);
    try {
      if (confirm.kind === 'application') {
        await api.delete(`/applications/${id}`);
        notify('Application deleted');
        navigate('/applications');
        return;
      }
      await api.delete(`/${confirm.kind === 'interview' ? 'interviews' : 'reminders'}/${confirm.id}`);
      notify(`${confirm.kind === 'interview' ? 'Interview round' : 'Reminder'} deleted`);
      setConfirm(null);
      reload();
    } catch (err) {
      notify(getErrorMessage(err), 'error');
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  }

  async function addReminder(e) {
    e.preventDefault();
    if (!reminder.title.trim()) return setReminderErrors({ title: 'Enter a title' });
    try {
      await api.post(`/applications/${id}/reminders`, reminder);
      setReminder((r) => ({ ...r, title: '' }));
      setReminderErrors({});
      notify('Reminder added');
      reload();
    } catch (err) {
      setReminderErrors(getFieldErrors(err));
      notify(getErrorMessage(err), 'error');
    }
  }

  const detail = (label, value) => (
    <div className="detail"><dt>{label}</dt><dd>{value || '-'}</dd></div>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <p className="muted small"><Link to="/applications">&larr; All applications</Link></p>
          <h1>{app.company}{app.isDemo && <span className="tag">Demo</span>}{app.archived && <span className="tag">Archived</span>}</h1>
          <p className="subtitle">{app.role}</p>
        </div>
        <div className="head-actions">
          <Link className="btn" to={`/applications/${id}/edit`}>Edit</Link>
          <button className="btn" onClick={() => run(() => api.patch(`/applications/${id}/archive`, { archived: !app.archived }), app.archived ? 'Application restored' : 'Application archived')}>
            {app.archived ? 'Unarchive' : 'Archive'}
          </button>
          <button className="btn btn-danger-outline" onClick={() => setConfirm({ kind: 'application', label: `${app.company} - ${app.role}` })}>Delete</button>
        </div>
      </div>

      <div className="grid-2">
        <section className="card" aria-labelledby="details-h">
          <h2 id="details-h">Details</h2>
          <div className="field">
            <label htmlFor="status-select">Pipeline stage</label>
            <div className="inline">
              <StatusBadge status={app.status} />
              <select id="status-select" value={app.status} onChange={(e) => run(() => api.patch(`/applications/${id}/status`, { status: e.target.value }), 'Status updated')}>
                {user.stages.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
            </div>
          </div>
          <dl className="details">
            {detail('Location', [app.location, labelOf(WORK_MODES, app.workMode)].filter(Boolean).join(' · '))}
            {detail('Salary range', formatSalary(app))}
            {detail('Source', app.source)}
            {detail('Applied', formatDate(app.appliedAt))}
            {detail('Next follow-up', app.nextFollowUpAt ? <span className={isOverdue(app.nextFollowUpAt) ? 'overdue' : ''}>{formatDate(app.nextFollowUpAt)}</span> : '')}
            {detail('Job link', app.jobUrl && <a href={app.jobUrl} target="_blank" rel="noopener noreferrer">Open posting</a>)}
            {detail('Contact', [app.contactName, app.contactEmail].filter(Boolean).join(' - '))}
          </dl>
          {app.notes && <><h3>Notes</h3><p className="pre">{app.notes}</p></>}
        </section>

        <section className="card" aria-labelledby="history-h">
          <h2 id="history-h">Status history</h2>
          <ol className="timeline">
            {[...app.statusHistory].reverse().map((h, i) => (
              <li key={i}><StatusBadge status={h.status} /> <span className="muted small">{formatDate(h.changedAt)}</span></li>
            ))}
          </ol>
        </section>
      </div>

      <section className="card" aria-labelledby="iv-h">
        <h2 id="iv-h">Interview rounds ({interviews.length})</h2>
        {interviews.length === 0 ? <p className="muted">No rounds yet. Add the first one below.</p> : (
          <ul className="list">
            {interviews.map((i) => (
              <li key={i._id} className="list-block">
                <div>
                  <strong>{labelOf(INTERVIEW_TYPES, i.type)}</strong> - {formatDateTime(i.scheduledAt)}
                  {i.interviewer && <span className="muted"> with {i.interviewer}</span>}
                  {i.prepNotes && <p className="pre small muted">{i.prepNotes}</p>}
                </div>
                <div className="row-end">
                  <label className="visually-hidden" htmlFor={`outcome-${i._id}`}>Outcome</label>
                  <select id={`outcome-${i._id}`} value={i.outcome} onChange={(e) => run(() => api.patch(`/interviews/${i._id}`, { outcome: e.target.value }), 'Outcome updated')}>
                    {OUTCOMES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                  <button className="btn btn-small btn-danger-outline" onClick={() => setConfirm({ kind: 'interview', id: i._id, label: `the ${labelOf(INTERVIEW_TYPES, i.type)} round` })}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <InterviewForm onSubmit={async (payload) => { await api.post(`/applications/${id}/interviews`, payload); notify('Interview round added'); reload(); }} />
      </section>

      <section className="card" aria-labelledby="rem-h">
        <h2 id="rem-h">Reminders ({reminders.length})</h2>
        {reminders.length === 0 ? <p className="muted">No reminders for this application.</p> : (
          <ul className="list">
            {reminders.map((r) => (
              <li key={r._id}>
                <label className="check">
                  <input type="checkbox" checked={r.done} onChange={() => run(() => api.patch(`/reminders/${r._id}`, { done: !r.done }), r.done ? 'Reminder reopened' : 'Reminder completed')} />
                  <span className={r.done ? 'done' : ''}>{r.title}</span>
                </label>
                <span className="row-end">
                  <span className={!r.done && isOverdue(r.dueAt) ? 'overdue' : 'muted'}>{formatDate(r.dueAt)}</span>
                  <button className="btn btn-small btn-danger-outline" onClick={() => setConfirm({ kind: 'reminder', id: r._id, label: `"${r.title}"` })}>Delete</button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <form className="subform inline-form" onSubmit={addReminder} noValidate>
          <div className="field">
            <label htmlFor="rem-title">New reminder</label>
            <input id="rem-title" value={reminder.title} maxLength={150} onChange={(e) => setReminder((r) => ({ ...r, title: e.target.value }))} aria-invalid={reminderErrors.title ? 'true' : undefined} />
            {reminderErrors.title && <p className="field-error">{reminderErrors.title}</p>}
          </div>
          <div className="field">
            <label htmlFor="rem-date">Due date</label>
            <input id="rem-date" type="date" value={reminder.dueAt} onChange={(e) => setReminder((r) => ({ ...r, dueAt: e.target.value }))} />
            {reminderErrors.dueAt && <p className="field-error">{reminderErrors.dueAt}</p>}
          </div>
          <button className="btn btn-primary">Add reminder</button>
        </form>
      </section>

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.kind === 'application' ? 'Delete this application?' : 'Delete this item?'}
        message={confirm?.kind === 'application'
          ? `"${confirm.label}" and all its interview rounds and reminders will be permanently deleted. This cannot be undone.`
          : `Delete ${confirm?.label}? This cannot be undone.`}
        busy={busy}
        onConfirm={confirmDelete}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}
