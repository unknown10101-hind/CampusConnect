const mongoose = require('mongoose');
const ApiError = require('./apiError');

function assertObjectId(id, label = 'Resource ID') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label}.`);
  }
}

function validateEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function validateRegisterInput(body) {
  const errors = [];
  if (!body.name || String(body.name).trim().length < 2) {
    errors.push('Name must be at least 2 characters.');
  }
  if (!validateEmail(body.email)) {
    errors.push('A valid campus email address is required.');
  }
  if (!body.password || String(body.password).length < 6) {
    errors.push('Password must be at least 6 characters.');
  }
  if (errors.length > 0) {
    throw new ApiError(400, errors[0], errors);
  }
}

function validateLoginInput(body) {
  if (!validateEmail(body.email) || !body.password) {
    throw new ApiError(400, 'Valid email and password are required.');
  }
}

function validateReportInput(body, isUpdate = false) {
  const errors = [];
  if (!isUpdate || body.itemName !== undefined) {
    if (!body.itemName || String(body.itemName).trim().length < 3) {
      errors.push('Item name must be at least 3 characters.');
    }
  }
  if (!isUpdate || body.category !== undefined) {
    if (!body.category || !String(body.category).trim()) {
      errors.push('Category is required.');
    }
  }
  if (!isUpdate || body.description !== undefined) {
    if (!body.description || String(body.description).trim().length < 10) {
      errors.push('Description must be at least 10 characters.');
    }
  }
  if (!isUpdate || body.location !== undefined) {
    if (!body.location || !String(body.location).trim()) {
      errors.push('Location is required.');
    }
  }
  if (!isUpdate || body.date !== undefined) {
    if (!body.date || !String(body.date).trim()) {
      errors.push('Date is required.');
    }
  }
  if (!isUpdate || body.approximateTime !== undefined) {
    if (!body.approximateTime || !String(body.approximateTime).trim()) {
      errors.push('Approximate time is required.');
    }
  }
  if (errors.length > 0) {
    throw new ApiError(400, errors[0], errors);
  }
}

function validateClaimInput(body) {
  assertObjectId(body.reportId, 'reportId');
  if (!body.explanation || String(body.explanation).trim().length < 10) {
    throw new ApiError(400, 'Claim explanation must be at least 10 characters.');
  }
}

function validateCommentInput(body) {
  assertObjectId(body.reportId, 'reportId');
  if (!body.content || String(body.content).trim().length < 2) {
    throw new ApiError(400, 'Comment content must be at least 2 characters.');
  }
}

module.exports = {
  assertObjectId,
  validateEmail,
  validateRegisterInput,
  validateLoginInput,
  validateReportInput,
  validateClaimInput,
  validateCommentInput,
};
