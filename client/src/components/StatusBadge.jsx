import { useAuth } from '../context/AuthContext.jsx';
import { DEFAULT_STAGES } from '../utils/format.js';

// Shows a stage using the user's own label (they can rename stages in Settings).
export default function StatusBadge({ status }) {
  const { user } = useAuth();
  const stages = user?.stages || DEFAULT_STAGES;
  const label = stages.find((s) => s.key === status)?.label || status;
  return <span className={`badge badge-${status}`}>{label}</span>;
}
