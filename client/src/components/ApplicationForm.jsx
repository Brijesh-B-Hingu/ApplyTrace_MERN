import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getErrorMessage, getFieldErrors } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { WORK_MODES, toDateInput } from '../utils/format.js';

const EMPTY = {
  company: '', role: '', jobUrl: '', location: '', workMode: 'unspecified', salaryMin: '', salaryMax: '',
  salaryCurrency: 'INR', source: '', status: 'applied', appliedAt: '', nextFollowUpAt: '', contactName: '', contactEmail: '', notes: '',
};

// Turns a saved application into form values (dates -> YYYY-MM-DD, nulls -> '').
function toFormValues(app) {
  if (!app) return { ...EMPTY, appliedAt: toDateInput(new Date()) };
  return {
    ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, app[k] ?? ''])),
    appliedAt: toDateInput(app.appliedAt), nextFollowUpAt: toDateInput(app.nextFollowUpAt),
  };
}

// Defined OUTSIDE the form component on purpose: a component created inside another
// component is re-created on every keystroke, which would make inputs lose focus.
function Field({ name, label, error, children, className = '' }) {
  return (
    <div className={`field ${className}`}>
      <label htmlFor={name}>{label}</label>
      {children}
      {error && <p className="field-error" id={`${name}-error`}>{error}</p>}
    </div>
  );
}

// Used for both "new" and "edit". `onSubmit(values)` must return a promise.
export default function ApplicationForm({ initial, submitLabel, onSubmit, cancelTo }) {
  const { user } = useAuth();
  const [values, setValues] = useState(() => toFormValues(initial));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (name) => (e) => setValues((v) => ({ ...v, [name]: e.target.value }));
  // Props shared by every input: id, value, change handler and accessibility attributes.
  const bind = (name) => ({
    id: name, name, value: values[name], onChange: set(name),
    'aria-invalid': errors[name] ? 'true' : undefined, 'aria-describedby': errors[name] ? `${name}-error` : undefined,
  });
  // Quick checks in the browser. The server validates again (never trust the client).
  function validate() {
    const e = {};
    if (!values.company.trim()) e.company = 'Company is required';
    if (!values.role.trim()) e.role = 'Role is required';
    if (values.jobUrl && !/^https?:\/\/\S+$/i.test(values.jobUrl.trim())) e.jobUrl = 'Job URL must start with http:// or https://';
    if (values.salaryMin !== '' && Number(values.salaryMin) < 0) e.salaryMin = 'Must be a positive number';
    if (values.salaryMin !== '' && values.salaryMax !== '' && Number(values.salaryMin) > Number(values.salaryMax)) {
      e.salaryMax = 'Maximum must be at least the minimum';
    }
    if (values.appliedAt && values.nextFollowUpAt && values.nextFollowUpAt < values.appliedAt) {
      e.nextFollowUpAt = 'Follow-up cannot be before the applied date';
    }
    if (values.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.contactEmail)) e.contactEmail = 'Enter a valid email';
    return e;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    const clientErrors = validate();
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSaving(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <form className="card form-grid" onSubmit={handleSubmit} noValidate>
      {formError && <div className="alert alert-error" role="alert">{formError}</div>}

      <Field error={errors.company} name="company" label="Company *"><input {...bind('company')} maxLength={100} autoComplete="off" /></Field>
      <Field error={errors.role} name="role" label="Role *"><input {...bind('role')} maxLength={120} /></Field>
      <Field error={errors.jobUrl} name="jobUrl" label="Job URL" className="span-2"><input {...bind('jobUrl')} type="url" placeholder="https://..." /></Field>
      <Field error={errors.location} name="location" label="Location"><input {...bind('location')} maxLength={100} /></Field>
      <Field error={errors.workMode} name="workMode" label="Work mode">
        <select {...bind('workMode')}>{WORK_MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select>
      </Field>
      <Field error={errors.salaryMin} name="salaryMin" label="Salary - minimum (per year)"><input {...bind('salaryMin')} type="number" min="0" /></Field>
      <Field error={errors.salaryMax} name="salaryMax" label="Salary - maximum (per year)"><input {...bind('salaryMax')} type="number" min="0" /></Field>
      <Field error={errors.salaryCurrency} name="salaryCurrency" label="Currency (3 letters)"><input {...bind('salaryCurrency')} maxLength={3} /></Field>
      <Field error={errors.source} name="source" label="Source"><input {...bind('source')} placeholder="LinkedIn, referral, ..." maxLength={60} /></Field>
      <Field error={errors.status} name="status" label="Status">
        <select {...bind('status')}>{user.stages.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select>
      </Field>
      <Field error={errors.appliedAt} name="appliedAt" label="Applied date"><input {...bind('appliedAt')} type="date" /></Field>
      <Field error={errors.nextFollowUpAt} name="nextFollowUpAt" label="Next follow-up date"><input {...bind('nextFollowUpAt')} type="date" /></Field>
      <Field error={errors.contactName} name="contactName" label="Contact person"><input {...bind('contactName')} maxLength={100} /></Field>
      <Field error={errors.contactEmail} name="contactEmail" label="Contact email"><input {...bind('contactEmail')} type="email" /></Field>
      <Field error={errors.notes} name="notes" label="Notes" className="span-2"><textarea {...bind('notes')} rows={4} maxLength={2000} /></Field>

      <div className="form-actions span-2">
        <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : submitLabel}</button>
        <Link className="btn" to={cancelTo}>Cancel</Link>
      </div>
    </form>
  );
}
