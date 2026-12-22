const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    reportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Report',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      required: [true, 'Comment content is required'],
      trim: true,
      minlength: 2,
      maxlength: 1000,
    },
    mentions: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['Approved', 'Flagged', 'Removed'],
      default: 'Approved',
      index: true,
    },
    flagReason: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Comment', commentSchema);
