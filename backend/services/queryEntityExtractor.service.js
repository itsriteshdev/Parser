/**
 * QueryEntityExtractorService
 * ----------------------------
 * Parses user queries to extract explicit entities and categorical filters.
 * Enables pre-filtering candidates before running vector similarity.
 */
class QueryEntityExtractorService {
  extractFilters(query) {
    if (!query) return { filters: {}, cleanQuery: '' };

    const filters = {};
    const q = query.trim();

    // 1. Extract Log Level
    const levelMatch = q.match(/\b(WARN|WARNING|ERROR|FATAL|INFO|DEBUG)\b/i);
    if (levelMatch) {
      filters.log_level = levelMatch[1].toUpperCase() === 'WARNING' ? 'WARN' : levelMatch[1].toUpperCase();
    }

    // 2. Extract Component / Thread
    const compMatch = q.match(/\b(PacketResponder|DataNode|NameNode|FSNamesystem|DataXceiver|BlockManager)\b/i);
    if (compMatch) {
      filters.component = compMatch[1];
    }

    // 3. Extract Block ID
    const blockMatch = q.match(/\b(blk_?-?\d+)\b/i);
    if (blockMatch) {
      filters.block_id = blockMatch[1];
    }

    return {
      filters,
      hasFilters: Object.keys(filters).length > 0,
      cleanQuery: q,
    };
  }
}

export default new QueryEntityExtractorService();
