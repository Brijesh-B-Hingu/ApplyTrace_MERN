import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, getErrorMessage } from '../api/client.js';
import Pagination from '../components/Pagination.jsx';
import { EmptyState, ErrorState, Spinner } from '../components/States.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useApi from '../hooks/useApi.js';
import { WORK_MODES, formatDate, isOverdue, labelOf } from '../utils/format.js';

const FILTER_KEYS = ['status', 'company', 'location', 'workMode', 'from', 'to', 'archived', 'sort'];

// Table view with filters + pagination + CSV export.
// The filters live in the URL (?status=applied&page=2) so a refresh keeps them.
export default function ApplicationsPage() {
  const { user } = useAuth();
  const notify = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState(() => Object.fromEntries(FILTER_KEYS.map((k) => [k, searchParams.get(k) || ''])));
  const [exporting, setExporting] = useState(false);

  const query = Object.fromEntries(searchParams);
  const { data, loading, error, reload } = useApi(() => api.get('/applications', { params: { limit: 10, ...query } }), [searchParams.toString()]);
  const hasFilters = FILTER_KEYS.some((k) => searchParams.get(k));

  const set = (name) => (e) => setFilters((f) => ({ ...f, [name]: e.target.value }));

  function applyFilters(e) {
    e.preventDefault();
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
    setSearchParams(params); // page resets to 1 because it is not included
  }
  function clearFilters() {
    setFilters(Object.fromEntries(FILTER_KEYS.map((k) => [k, ''])));
    setSearchParams({});
  }
  function goToPage(page) {
    setSearchParams({ ...query, page: String(page) });
  }

  async function exportCsv() {
    setExporting(true);
    try {
      const { page, ...exportParams } = query; // eslint-disable-line no-unused-vars
      const res = await api.get('/applications/export.csv', { params: exportParams, responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `applytrack-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      notify('CSV downloaded');
    } catch (err) {
      notify(getErrorMessage(err, 'Export failed'), 'error');
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>Applications</h1>
        <div className="head-actions">
          <button className="btn" onClick={exportCsv} disabled={exporting}>{exporting ? 'Exporting...' : 'Export CSV'}</button>
          <Link className="btn btn-primary" to="/applications/new">+ Add application</Link>
        </div>
      </div>

      <form className="card filters" onSubmit={applyFilters} aria-label="Filter applications">
        <div className="field">
          <label htmlFor="f-status">Status</label>
          <select id="f-status" value={filters.status} onChange={set('status')}>
            <option value="">All</option>
            {user.stages.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="f-company">Company</label><input id="f-company" value={filters.company} onChange={set('company')} /></div>
        <div className="field"><label htmlFor="f-location">Location</label><input id="f-location" value={filters.location} onChange={set('location')} /></div>
        <div className="field">
          <label htmlFor="f-mode">Work mode</label>
          <select id="f-mode" value={filters.workMode} onChange={set('workMode')}>
            <option value="">Any</option>
            {WORK_MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="f-from">Applied from</label><input id="f-from" type="date" value={filters.from} onChange={set('from')} /></div>
        <div className="field"><label htmlFor="f-to">Applied to</label><input id="f-to" type="date" value={filters.to} onChange={set('to')} /></div>
        <div className="field">
          <label htmlFor="f-arch">Show</label>
          <select id="f-arch" value={filters.archived} onChange={set('archived')}>
            <option value="">Active</option>
            <option value="true">Archived</option>
            <option value="all">Active + archived</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-sort">Sort by</label>
          <select id="f-sort" value={filters.sort} onChange={set('sort')}>
            <option value="">Recently updated</option>
            <option value="-appliedAt">Newest applied</option>
            <option value="appliedAt">Oldest applied</option>
            <option value="company">Company A-Z</option>
            <option value="nextFollowUpAt">Next follow-up</option>
          </select>
        </div>
        <div className="filter-actions">
          <button className="btn btn-primary">Apply filters</button>
          {hasFilters && <button type="button" className="btn" onClick={clearFilters}>Clear</button>}
        </div>
      </form>

      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : data.data.length === 0 ? (
        <EmptyState
          title={hasFilters ? 'No applications match your filters' : 'No applications yet'}
          message={hasFilters ? 'Try removing some filters.' : 'Add your first application to start tracking.'}
          action={hasFilters ? <button className="btn" onClick={clearFilters}>Clear filters</button> : <Link className="btn btn-primary" to="/applications/new">Add application</Link>}
        />
      ) : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Company / role</th><th>Status</th><th>Location</th><th>Applied</th><th>Follow-up</th></tr>
              </thead>
              <tbody>
                {data.data.map((a) => (
                  <tr key={a._id} className={a.archived ? 'row-archived' : ''}>
                    <td>
                      <Link to={`/applications/${a._id}`}><strong>{a.company}</strong></Link>
                      {a.isDemo && <span className="tag">Demo</span>}
                      {a.archived && <span className="tag">Archived</span>}
                      <div className="muted small">{a.role}</div>
                    </td>
                    <td><StatusBadge status={a.status} /></td>
                    <td>{a.location || '-'}<div className="muted small">{labelOf(WORK_MODES, a.workMode)}</div></td>
                    <td>{formatDate(a.appliedAt)}</td>
                    <td className={isOverdue(a.nextFollowUpAt) && !['rejected', 'withdrawn'].includes(a.status) ? 'overdue' : ''}>{formatDate(a.nextFollowUpAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination pagination={data.pagination} onPage={goToPage} />
        </>
      )}
    </>
  );
}
