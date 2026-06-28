class ExtractorService {
  extractParameters(text) {
    if (!text) {
      return {
        ips: [],
        timestamps: [],
        ids: [],
        servers: [],
        numbers: [],
        metadata: {
          component: null,
          level: null,
          blockId: null,
          eventId: null,
        },
        formattedString: 'none'
      };
    }

    // 1. IP Addresses (IPv4 and IPv6)
    const ipv4Pattern = /\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/g;
    const ipv6Pattern = /\b(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}\b/g;
    const ips = [
      ...(text.match(ipv4Pattern) || []),
      ...(text.match(ipv6Pattern) || [])
    ];

    // 2. Timestamps / Dates
    const isoDateTimePattern = /\b\d{4}[-/]\d{2}[-/]\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?\b/g;
    const commonTimePattern = /\b\d{2}:\d{2}:\d{2}(?:\.\d+)?\b/g;
    const logDatePattern = /\b\d{2}\/[A-Za-z]{3}\/\d{4}:\d{2}:\d{2}:\d{2}\b/g;
    const timestamps = [
      ...(text.match(isoDateTimePattern) || []),
      ...(text.match(logDatePattern) || []),
      ...(text.match(commonTimePattern) || [])
    ];
    const uniqueTimestamps = [...new Set(timestamps)];

    // 3. Log Metadata (Level, Component, BlockID, EventID)
    const levelMatch = text.match(/\b(INFO|WARN|WARNING|ERROR|FATAL|DEBUG|TRACE)\b/i);
    const logLevel = levelMatch ? levelMatch[1].toUpperCase() : null;

    const componentMatch = text.match(/\b(DataNode|NameNode|PacketResponder|FSNamesystem|DataXceiver|BlockManager|ClientNamenodeProtocol|JournalNode|DFSClient)\b/i);
    const component = componentMatch ? componentMatch[1] : null;

    const blockMatch = text.match(/\b(blk_?-?\d+)\b/i);
    const blockId = blockMatch ? blockMatch[1] : null;

    const eventMatch = text.match(/\b(E\d+|EventId:\s*\w+)\b/i);
    const eventId = eventMatch ? eventMatch[1] : null;

    // 4. IDs (UUIDs, transaction keys, session IDs, request IDs, hex IDs)
    const uuidPattern = /\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b/g;
    const hexPattern = /\b0x[0-9a-fA-F]+\b/g;
    const customIdPattern = /\b(?:id|req|tx|session|usr|job)[-=_][a-zA-Z0-9]+\b/gi;
    const ids = [
      ...(blockId ? [blockId] : []),
      ...(text.match(uuidPattern) || []),
      ...(text.match(hexPattern) || []),
      ...(text.match(customIdPattern) || [])
    ];

    // 5. Server Names / Hostnames
    const serverPattern = /\b(?:server|node|host|db|web|app|worker)[-_a-zA-Z0-9]+\b/gi;
    const servers = text.match(serverPattern) || [];
    const filteredServers = [...new Set([...(component ? [component] : []), ...servers])].filter(srv => !ids.includes(srv));

    // 6. Numeric Metrics
    const sizePattern = /\b\d+(?:\.\d+)?\s*(?:KB|MB|GB|TB|B|bytes)\b/gi;
    const sizes = text.match(sizePattern) || [];
    const genericNumberPattern = /\b\d+(?:\.\d+)?\b/g;
    const allNumbers = text.match(genericNumberPattern) || [];
    const filteredNumbers = allNumbers.filter(num => {
      return !ips.some(ip => ip.includes(num)) &&
             !uniqueTimestamps.some(ts => ts.includes(num)) &&
             !ids.some(id => id.includes(num));
    });

    const numbers = [...new Set([...sizes, ...filteredNumbers])];

    // Formatted string for parameter embeddings
    const parts = [];
    if (logLevel) parts.push(`Level: ${logLevel}`);
    if (component) parts.push(`Component: ${component}`);
    if (blockId) parts.push(`BlockID: ${blockId}`);
    if (ips.length > 0) parts.push(`IPs: ${[...new Set(ips)].join(',')}`);
    if (uniqueTimestamps.length > 0) parts.push(`Timestamps: ${uniqueTimestamps.join(',')}`);
    if (ids.length > 0) parts.push(`IDs: ${[...new Set(ids)].join(',')}`);
    if (filteredServers.length > 0) parts.push(`Servers: ${filteredServers.join(',')}`);

    const formattedString = parts.length > 0 ? parts.join(' | ') : 'none';

    return {
      ips: [...new Set(ips)],
      timestamps: uniqueTimestamps,
      ids: [...new Set(ids)],
      servers: filteredServers,
      numbers,
      metadata: {
        component,
        level: logLevel,
        blockId,
        eventId
      },
      formattedString
    };
  }
}

export default new ExtractorService();
