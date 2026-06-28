/**
 * MetadataExtractorService
 * ------------------------
 * Extracts Hadoop & HDFS specific metadata fields during file ingestion.
 * Fields extracted:
 *   - component    (e.g., PacketResponder, DataNode, NameNode, FSNamesystem, DataXceiver)
 *   - log_level    (e.g., INFO, WARN, ERROR, FATAL, DEBUG)
 *   - timestamp    (ISO dates or standard log timestamps)
 *   - event_id     (e.g., E3, E5, EventId: X)
 *   - block_id     (e.g., blk_1001, blk_-1073741829)
 *   - pid          (Process ID)
 *   - thread_name  (Thread identification strings)
 */
class MetadataExtractorService {
  extract(text) {
    if (!text) {
      return {
        component: null,
        log_level: null,
        timestamp: null,
        event_id: null,
        block_id: null,
        pid: null,
        thread_name: null,
        formattedMetadata: 'none',
      };
    }

    // 1. Log Level
    const levelMatch = text.match(/\b(INFO|WARN|WARNING|ERROR|FATAL|DEBUG|TRACE)\b/i);
    const log_level = levelMatch ? levelMatch[1].toUpperCase() : null;

    // 2. Component
    const componentMatch = text.match(
      /\b(PacketResponder|DataNode|NameNode|FSNamesystem|DataXceiver|BlockManager|ClientNamenodeProtocol|JournalNode|DFSClient)\b/i
    );
    const component = componentMatch ? componentMatch[1] : null;

    // 3. Block ID
    const blockMatch = text.match(/\b(blk_?-?\d+)\b/i);
    const block_id = blockMatch ? blockMatch[1] : null;

    // 4. Event ID
    const eventMatch = text.match(/\b(E\d+|EventId:\s*[\w\-]+)\b/i);
    const event_id = eventMatch ? eventMatch[1] : null;

    // 5. Process ID (PID)
    const pidMatch = text.match(/\b(?:Pid|PID|ProcessID)[\s:=]*(\d+)\b/i) || text.match(/\[(\d{3,6})\]/);
    const pid = pidMatch ? pidMatch[1] : null;

    // 6. Thread Name
    const threadMatch = text.match(/\b(PacketResponder\s*\d*|IPC\s*Client|IPC\s*Server\s*handler\s*\d+|DataXceiverServer)\b/i);
    const thread_name = threadMatch ? threadMatch[1] : null;

    // 7. Timestamp
    const tsMatch = text.match(/\b\d{4}[-/]\d{2}[-/]\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?\b/) || text.match(/\b\d{2}:\d{2}:\d{2}(?:\.\d+)?\b/);
    const timestamp = tsMatch ? tsMatch[0] : null;

    // Build formatted metadata string for dense embedding inclusion
    const parts = [];
    if (log_level) parts.push(`Level:${log_level}`);
    if (component) parts.push(`Component:${component}`);
    if (block_id) parts.push(`BlockID:${block_id}`);
    if (pid) parts.push(`PID:${pid}`);
    if (thread_name) parts.push(`Thread:${thread_name}`);

    return {
      component,
      log_level,
      timestamp,
      event_id,
      block_id,
      pid,
      thread_name,
      formattedMetadata: parts.length > 0 ? parts.join(' | ') : 'none',
    };
  }
}

export default new MetadataExtractorService();
