const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema(
  {
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    itemName: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      minlength: 3,
      maxlength: 150,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    reportType: {
      type: String,
      enum: ['lost', 'found'],
      required: true,
      index: true,
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
    },
    date: {
      type: String,
      required: [true, 'Date is required'],
      trim: true,
    },
    approximateTime: {
      type: String,
      required: [true, 'Approximate time is required'],
      trim: true,
    },
    imageUrl: {
      type: String,
      default: '',
    },
    imagePublicId: {
      type: String,
      default: '',
    },
    textEmbedding: {
      type: [Number],
      default: [],
    },
    embeddingVersion: {
      type: String,
      default: '',
    },
    imageEmbedding: {
      type: [Number],
      default: [],
    },
    status: {
      type: String,
      enum: ['Open', 'Matched', 'Claim Pending', 'Recovered', 'Closed', 'Flagged'],
      default: 'Open',
      index: true,
    },
    aiProcessingStatus: {
      type: String,
      enum: ['Pending', 'Queued', 'Completed', 'Failed'],
      default: 'Pending',
    },
    aiError: {
      type: String,
      default: '',
    },
    views: {
      type: Number,
      default: 0,
    },
    flagReason: {
      type: String,
      trim: true,
      default: '',
    },
    flaggedBy: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'User',
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

reportSchema.index({ itemName: 'text', description: 'text', location: 'text', category: 'text' });

module.exports = mongoose.model('Report', reportSchema);
