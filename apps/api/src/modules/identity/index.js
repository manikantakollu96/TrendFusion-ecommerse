module.exports = {
  authRouter: require('./auth.routes'),
  errorHandler: require('../../middleware/error-handler').errorHandler,
};
