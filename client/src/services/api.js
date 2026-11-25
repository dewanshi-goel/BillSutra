import axios from 'axios';

// One Axios instance for the whole app.
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api' });

// Request interceptor: attach the JWT to every call.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response interceptor: a 401 on a protected call means the token is invalid/expired.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isAuthCall = err.config?.url?.includes('/auth/login') || err.config?.url?.includes('/auth/register');
    if (err.response?.status === 401 && !isAuthCall) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// Pull a readable message out of our standard error format.
export const getErrorMessage = (err) =>
  err.response?.data?.errors?.[0]?.message || err.response?.data?.message || err.message || 'Something went wrong';

export default api;