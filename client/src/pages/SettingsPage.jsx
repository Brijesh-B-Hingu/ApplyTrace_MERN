import { useState } from 'react';
import { api, getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { DEFAULT_STAGES } from '../utils/format.js';

// Lets the user rename and re-order pipeline stages (the stage keys stay fixed).
export default function SettingsPage() {
  const { user, setUser } = useAuth();
  const notify = useToast();
  const [stages, setStages] = useState(user.stages);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const rename = (index, label) => setStages((list) => list.map((s, i) => (i === index ? { ...s, label } : s)));
  function move(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= stages.length) return;
    setStages((list) => {
      const copy = [...list];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  }

  async function save(e) {
    e.preventDefault();
    setError('');
    if (stages.some((s) => !s.label.trim())) return setError('Stage names cannot be empty');
    setSaving(true);
    try {
      const res = await api.put('/auth/stages', { stages });
      setUser(res.data.user);
      notify('Pipeline saved');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="page-head"><h1>Settings</h1></div>
      <section className="card">
        <h2>Account</h2>
        <p><strong>{user.name}</strong> <span className="muted">({user.email})</span> <span className="tag">{user.role}</span></p>
      </section>

      <form className="card" onSubmit={save} noValidate>
        <h2>Pipeline stages</h2>
        <p className="muted">Rename stages and change their order. The order is used on the board and in dropdowns.</p>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <ul className="stage-editor">
          {stages.map((s, i) => (
            <li key={s.key}>
              <label className="visually-hidden" htmlFor={`stage-${s.key}`}>Name for stage {i + 1}</label>
              <input id={`stage-${s.key}`} value={s.label} maxLength={30} onChange={(e) => rename(i, e.target.value)} />
              <button type="button" className="btn btn-small" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${s.label} up`}>&uarr;</button>
              <button type="button" className="btn btn-small" onClick={() => move(i, 1)} disabled={i === stages.length - 1} aria-label={`Move ${s.label} down`}>&darr;</button>
            </li>
          ))}
        </ul>
        <div className="form-actions">
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save pipeline'}</button>
          <button type="button" className="btn" onClick={() => setStages(DEFAULT_STAGES)}>Reset to defaults</button>
        </div>
      </form>
    </>
  );
}
