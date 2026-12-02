import { useState } from 'react';
import { getErrorMessage, getFieldErrors } from '../api/client.js';
import { INTERVIEW_TYPES, toDateTimeLocal } from '../utils/format.js';

// Adds one interview round to an application. `onSubmit(payload)` returns a promise.
export default function InterviewForm({ onSubmit }) {
  const blank = () => ({ scheduledAt: toDateTimeLocal(new Date(Date.now() + 86400000)), type: 'technical', interviewer: '', prepNotes: '' });
  const [values, setValues] = useState(blank);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (name) => (e) => setValues((v) => ({ ...v, [name]: e.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    if (!values.scheduledAt) return setErrors({ scheduledAt: 'Pick a date and time' });
    setErrors({});
    setSaving(true);
    try {
      // datetime-local has no time zone, so convert it to a real ISO timestamp here.
      await onSubmit({ ...values, scheduledAt: new Date(values.scheduledAt).toISOString() });
      setValues(blank());
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="subform" onSubmit={handleSubmit} noValidate>
      <h3>Add interview round</h3>
      {formError && <div className="alert alert-error" role="alert">{formError}</div>}
      <div className="form-grid">
        <div className="field">
          <label htmlFor="iv-date">Date and time *</label>
          <input id="iv-date" type="datetime-local" value={values.scheduledAt} onChange={set('scheduledAt')} aria-invalid={errors.scheduledAt ? 'true' : undefined} />
          {errors.scheduledAt && <p className="field-error">{errors.scheduledAt}</p>}
        </div>
        <div className="field">
          <label htmlFor="iv-type">Type</label>
          <select id="iv-type" value={values.type} onChange={set('type')}>
            {INTERVIEW_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="field span-2">
          <label htmlFor="iv-who">Interviewer</label>
          <input id="iv-who" value={values.interviewer} onChange={set('interviewer')} maxLength={100} />
        </div>
        <div className="field span-2">
          <label htmlFor="iv-notes">Preparation notes</label>
          <textarea id="iv-notes" rows={3} value={values.prepNotes} onChange={set('prepNotes')} maxLength={2000} />
          {errors.prepNotes && <p className="field-error">{errors.prepNotes}</p>}
        </div>
      </div>
      <button className="btn btn-primary" disabled={saving}>{saving ? 'Adding...' : 'Add round'}</button>
    </form>
  );
}
