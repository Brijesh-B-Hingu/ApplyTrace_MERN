import { Link } from 'react-router-dom';
import { EmptyState } from '../components/States.jsx';

export default function NotFoundPage() {
  return <EmptyState title="Page not found" message="The page you are looking for does not exist." action={<Link className="btn btn-primary" to="/">Back to dashboard</Link>} />;
}
