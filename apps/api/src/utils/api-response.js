function sendSuccess(res, data = {}, status = 200) {
  return res.status(status).json({ success: true, data });
}

function sendFailure(res, { message = 'Request failed.', errors = [], status = 400 } = {}) {
  return res.status(status).json({ success: false, message, errors });
}

module.exports = { sendSuccess, sendFailure };
