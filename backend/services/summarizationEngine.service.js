import qaService from './qa.service.js';

/**
 * SummarizationEngineService
 * --------------------------
 * Clusters related logs and generates structured system issue summaries.
 */
class SummarizationEngineService {
  async execute(query, contexts, qaOptions = {}) {
    if (!contexts || contexts.length === 0) {
      return { answer: 'No log records available to summarize.', operation: 'summary' };
    }

    // Cluster logs by Level and Component
    const clusters = new Map();
    contexts.forEach(ctx => {
      const key = `${ctx.metadata?.component || 'General'}:${ctx.metadata?.log_level || 'INFO'}`;
      if (!clusters.has(key)) clusters.set(key, []);
      clusters.get(key).push(ctx);
    });

    const clusterSummaryParts = [];
    for (const [key, docs] of clusters.entries()) {
      clusterSummaryParts.push(`• **${key}** (${docs.length} occurrences): Sample -> "${docs[0].rawText.substring(0, 120)}..."`);
    }

    const structuredSummary = `**System Log Failure & Issue Overview:**\n\n${clusterSummaryParts.join('\n')}`;

    return {
      answer: structuredSummary,
      data: { clusterCount: clusters.size, totalLogs: contexts.length },
      operation: 'summary'
    };
  }
}

export default new SummarizationEngineService();
