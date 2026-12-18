const { sendFailure } = require('../utils/api-response');

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.auth) {
      return sendFailure(res, { status: 401, message: 'Sign in to continue.', errors: [{ code: 'AUTHENTICATION_REQUIRED' }] });
    }
    if (!roles.includes(req.auth.role)) {
      return sendFailure(res, { status: 403, message: 'You do not have permission to perform this action.', errors: [{ code: 'FORBIDDEN' }] });
    }
    return next();
  };
}

function requireApprovedSeller(req, res, next) {
  if (!req.auth) {
    return sendFailure(res, { status: 401, message: 'Sign in to continue.', errors: [{ code: 'AUTHENTICATION_REQUIRED' }] });
  }
  if (req.auth.role !== 'SELLER') {
    return sendFailure(res, { status: 403, message: 'Seller access is required.', errors: [{ code: 'SELLER_ACCESS_REQUIRED' }] });
  }
  if (req.auth.sellerApprovalStatus !== 'approved') {
    return sendFailure(res, { status: 403, message: 'Seller approval is required for this action.', errors: [{ code: 'SELLER_APPROVAL_REQUIRED' }] });
  }
  return next();
}

module.exports = { requireRole, requireApprovedSeller };
