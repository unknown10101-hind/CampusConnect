/**
 * Task 4 AI Matching Pipeline Placeholder Service.
 *
 * AI similarity scoring, embeddings, and cross-matching are intentionally
 * deferred to Task 4. This service prepares the asynchronous hook and model
 * status transitions so Task 4 can plug in directly without breaking Task 2 APIs.
 */

async function queueReportForAiMatching(report) {
  if (!report) return null;
  report.aiProcessingStatus = 'Queued';
  await report.save();
  return {
    reportId: report._id.toString(),
    aiProcessingStatus: report.aiProcessingStatus,
    queuedAt: new Date().toISOString(),
  };
}

function getPipelineMetadata() {
  return {
    enabled: false,
    stage: 'prepared-for-task-4',
    supportedModels: ['textEmbedding', 'imageSimilarity', 'locationCompatibility'],
  };
}

module.exports = {
  queueReportForAiMatching,
  getPipelineMetadata,
};
