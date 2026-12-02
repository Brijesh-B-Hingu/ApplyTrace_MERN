import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getErrorMessage } from '../api/client.js';
import Pagination from '../components/Pagination.jsx';
import { EmptyState, ErrorState, Spinner } from '../components/States.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useApi from '../hooks/useApi.js';
import { INTERVIEW_TYPES, OUTCOMES, formatDateTime, labelOf } from '../utils/format.js';

export default function InterviewsPage() {
  const notify = useToast();
  const [when, setWhen] = useState('upcoming');
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useApi(() => api.get('/interviews', { params: { when, page, limit: 10 } }), [when, page]);

  function switchTab(next) {
    setWhen(next);
    setPage(1);
  }

  async function changeOutcome(id, outcome) {
    try {
      await api.patch(`/interviews/${id}`, { outcome });
      notify('Outcome updated');
      reload();
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  }

  return (
    <>
      <div className="page-head"><h1>Interviews</h1></div>
      <div className="tabs" role="tablist" aria-label="Interview filter">
        {[['upcoming', 'Upcoming'], ['past', 'Past']].map(([key, label]) => (
          <button key={key} role="tab" aria-selected={when === key} className={`tab ${when === key ? 'active' : ''}`} onClick={() => switchTab(key)}>{label}</button>
        ))}
      </div>

      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : data.data.length === 0 ? (
        <EmptyState title={when === 'upcoming' ? 'No upcoming interviews' : 'No past interviews'}
          message="Open an application and add an interview round to see it here."
          action={<Link className="btn" to="/applications">Go to applications</Link>} />
      ) : (
        <>
          <ul className="card list">
            {data.data.map((i) => (
              <li key={i._id} className="list-block">
                <div>
                  <Link to={`/applications/${i.application._id}`}><strong>{i.application.company}</strong> - {i.application.role}</Link>
                  <div className="muted">{formatDateTime(i.scheduledAt)} - {labelOf(INTERVIEW_TYPES, i.type)}{i.interviewer && ` with ${i.interviewer}`}</div>
                  {i.prepNotes && <p className="pre small muted">{i.prepNotes}</p>}
                </div>
                <div className="row-end">
                  <label className="visually-hidden" htmlFor={`o-${i._id}`}>Outcome</label>
                  <select id={`o-${i._id}`} value={i.outcome} onChange={(e) => changeOutcome(i._id, e.target.value)}>
                    {OUTCOMES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              </li>
            ))}
          </ul>
          <Pagination pagination={data.pagination} onPage={setPage} />
        </>
      )}
    </>
  );
}
