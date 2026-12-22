const mongoose = require('mongoose');

const claimSchema = new mongoose.Schema(
  {
    reportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Report',
      required: true,
      index: true,
    },
    claimantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    explanation: {
      type: String,
      required: [true, 'Claim explanation is required'],
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    identifyingDetails: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    proofImages: {
      type: [
        {
          imageUrl: { type: String, required: true },
          imagePublicId: { type: String, default: '' },
        },
      ],
      default: [],
    },
    status: {
      type: String,
      enum: ['Pending', 'Under Review', 'More Info Requested', 'Approved', 'Rejected', 'Completed'],
      default: 'Pending',
      index: true,
    },
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    adminNotes: {
      type: String,
      trim: true,
      default: '',
    },
    handoverVerified: {
      type: Boolean,
      default: false,
    },
    verificationCode: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Claim', claimSchema);
