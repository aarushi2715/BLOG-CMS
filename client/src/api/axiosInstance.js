import axios from 'axios';

import {
  getAccessToken,
  setAccessToken,
  clearAccessToken,
  notifyAuthFailure,
} from './tokenStore';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

// Attach access token to outgoing requests
api.interceptors.request.use((config) => {
  const token = getAccessToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Keep only one refresh request running at a time
//if it isnull then nothing is running 
//if truethy then one is running and hence nothing else can run 
let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  //response succeeds passed

  //error
  async (error) => {
    const originalRequest = error.config;

    if (!originalRequest || error.response?.status !== 401) {
      //if request is falsy or the error is not 401 then pass error to catch
      return Promise.reject(error);
    }

    const url = originalRequest.url || '';

   //these 3 routes wotn give 401 so pass their error to the catch block
    if (
      url.includes('/auth/login') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/logout')
    ) {
      return Promise.reject(error);
    }

    // Do not retry the same request repeatedly.
    if (originalRequest._retry) {
      return Promise.reject(error);
    }
//Marks this specific request so if refreshing succeeds and 
// retries it, and it still gets 401, it won't keep retrying 
// the same request forever.
    originalRequest._retry = true;

    try {
      if (!refreshPromise) {
        //if it is null then post the url and get new token
        //put the new token inside the request
        refreshPromise = axios
          .post(
            `${api.defaults.baseURL}/auth/refresh`,
            {},
            { withCredentials: true }
          )
          .then((response) => {
            const newToken = response.data.accessToken;

            setAccessToken(newToken);

            return newToken;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      const newToken = await refreshPromise;

      //get the token put it in the original request 

      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${newToken}`;

      // Retry the original request with the new token.
      return api(originalRequest);
    } catch (refreshError) {
      clearAccessToken();
      notifyAuthFailure();

      return Promise.reject(refreshError);
    }
  }
);

export default api;