import axios from 'axios';

// One Axios instance for the whole app.
// withCredentials => the browser sends/receives the HttpOnly login cookie.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
});

// If the session expires while using the app, tell AuthContext to log the user out.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthCall = error.config?.url?.startsWith('/auth/');
    if (error.response?.status === 401 && !isAuthCall) window.dispatchEvent(new Event('auth:expired'));
    return Promise.reject(error);
  }
);

export const getErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.request) return 'Cannot reach the server. Is the API running?';
  return fallback;
};

// Field-level errors from the server: { fieldName: 'message' }
export const getFieldErrors = (error) => error.response?.data?.errors || {};
