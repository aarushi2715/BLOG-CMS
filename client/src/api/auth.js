import api from './axiosInstance';

export const loginUser = (data) => {
  return api.post('/auth/login', data);
};

export const refreshUserSession = () => {
  return api.post('/auth/refresh');
};

export const logoutUser = () => {
  return api.post('/auth/logout');
};

export const fetchCurrentUser = () => {
  return api.get('/auth/me');
};