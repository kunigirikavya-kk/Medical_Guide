const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || 'Something went wrong. Please try again.');
    error.status = response.status;
    throw error;
  }
  return payload;
}

export const getApiStatus = () => request('/health');
export const searchHospitals = ({ city, name = "", refresh = false } = {}) => {
  const query = new URLSearchParams({ city, ...(name ? { name } : {}), ...(refresh ? { refresh: "1" } : {}) }).toString();
  return request(`/hospitals/search?${query}`);
};
export const getDoctors = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/doctors${query ? `?${query}` : ''}`);
};
export const registerUser = (data) => request('/auth/register', { method: 'POST', body: JSON.stringify(data) });
export const loginUser = (data) => request('/auth/login', { method: 'POST', body: JSON.stringify(data) });
export const getCurrentUser = () => request('/auth/me');
export const logoutUser = () => request('/auth/logout', { method: 'POST' });
export const updateUserProfile = (data) => request('/auth/profile', { method: 'PATCH', body: JSON.stringify(data) });

// Appointment endpoints use the authenticated HttpOnly session cookie.
// The server derives userId from the session; never send a userId from the client.
export const getAppointments = () => request('/appointments');
export const createAppointment = (data) => request('/appointments', {
  method: 'POST',
  body: JSON.stringify(data),
});
export const cancelAppointment = (id) => request(`/appointments/${encodeURIComponent(id)}/cancel`, {
  method: 'PATCH',
});
