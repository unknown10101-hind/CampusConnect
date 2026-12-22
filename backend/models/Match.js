const mongoose = require('mongoose');

const matchSchema = new mongoose.Schema(
  {
    lostReportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Report',
      required: true,
      index: true,
    },
    foundReportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Report',
      required: true,
      index: true,
    },
    descriptionSimilarity: {
      type: Number,
      min: 0,
      max: 1,
      default: 0,
    },
    imageSimilarity: {
      type: Number,
      min: 0,
      max: 1,
      default: null,
    },
    locationCompatibility: {
      type: Number,
      min: 0,
      max: 1,
      default: 0,
    },
    dateTimeCompatibility: {
      type: Number,
      min: 0,
      max: 1,
      default: 0,
    },
    categoryCompatibility: {
      type: Number,
      min: 0,
      max: 1,
      default: 0,
    },
    finalRankingScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    matchingDetails: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    status: {
      type: String,
      enum: ['Suggested', 'Pending Review', 'Relevant', 'Irrelevant', 'Confirmed', 'Dismissed'],
      default: 'Suggested',
    },
  },
  {
    timestamps: true,
  }
);

matchSchema.index({ lostReportId: 1, foundReportId: 1 }, { unique: true });

module.exports = mongoose.model('Match', matchSchema);
