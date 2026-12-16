const isProduction = process.env.NODE_ENV === 'production';

export const setRefreshCookie = (res, token) => {
  const days = Number(
    process.env.REFRESH_TOKEN_EXPIRES_DAYS || 7
  );

  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: days * 24 * 60 * 60 * 1000,//milisec
  });
};

export const clearRefreshCookie = (res) => {
    //res for browser
  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: isProduction,//sent over https
    sameSite: isProduction ? 'none' : 'lax',
    path: '/api/auth',
  });
};