import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import ApplicationForm from '../components/ApplicationForm.jsx';
import { ErrorState, Spinner } from '../components/States.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useApi from '../hooks/useApi.js';

export default function ApplicationEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const notify = useToast();
  const { data, loading, error, reload } = useApi(() => api.get(`/applications/${id}`), [id]);

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  async function save(values) {
    await api.patch(`/applications/${id}`, values);
    notify('Changes saved');
    navigate(`/applications/${id}`);
  }

  return (
    <>
      <div className="page-head"><h1>Edit application</h1></div>
      <ApplicationForm initial={data.application} submitLabel="Save changes" onSubmit={save} cancelTo={`/applications/${id}`} />
    </>
  );
}
