import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import ApplicationForm from '../components/ApplicationForm.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function ApplicationNewPage() {
  const navigate = useNavigate();
  const notify = useToast();

  async function create(values) {
    const res = await api.post('/applications', values);
    notify('Application added');
    navigate(`/applications/${res.data.application._id}`);
  }

  return (
    <>
      <div className="page-head"><h1>Add application</h1></div>
      <ApplicationForm submitLabel="Add application" onSubmit={create} cancelTo="/applications" />
    </>
  );
}
