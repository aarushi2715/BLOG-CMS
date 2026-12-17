let accessToken = null;
let authFailureHandler = null;

//small in-memory storage location for the access token.
//Axios needs access to the current access token, but Axios should not depend on React Context.

export const getAccessToken = () => {
    return accessToken;
}

export const setAccessToken = (token) => {
  accessToken = token;
};

export const clearAccessToken = () => {
  accessToken = null;
};

export const setAuthFailureHandler = (handler) => {
  authFailureHandler = handler;
};

export const notifyAuthFailure = () => {
  authFailureHandler?.();
};
