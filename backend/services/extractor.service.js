class ExtractorService {
  extractParameters(text) {
    if (!text) {
      return {
        ips: [],
        timestamps: [],
        ids: [],
        servers: [],
        numbers: [],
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
    // e.g., 2026-06-27T20:59:14.000Z, 2026-06-27 20:59:14, 27/Jun/2026:20:59:14 +0000, 20:59:14
    const isoDateTimePattern = /\b\d{4}[-/]\d{2}[-/]\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?\b/g;
    const commonTimePattern = /\b\d{2}:\d{2}:\d{2}(?:\.\d+)?\b/g;
    const logDatePattern = /\b\d{2}\/[A-Za-z]{3}\/\d{4}:\d{2}:\d{2}:\d{2}\b/g;
    const timestamps = [
      ...(text.match(isoDateTimePattern) || []),
      ...(text.match(logDatePattern) || []),
      ...(text.match(commonTimePattern) || [])
    ];

    // Deduplicate timestamps if nested regex patterns double match
    const uniqueTimestamps = [...new Set(timestamps)];

    // 3. IDs (UUIDs, transaction keys, session IDs, request IDs, hex IDs)
    const uuidPattern = /\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b/g;
    const hexPattern = /\b0x[0-9a-fA-F]+\b/g;
    const customIdPattern = /\b(?:id|req|tx|session|usr|job)[-=_][a-zA-Z0-9]+\b/gi;
    const ids = [
      ...(text.match(uuidPattern) || []),
      ...(text.match(hexPattern) || []),
      ...(text.match(customIdPattern) || [])
    ];

    // 4. Server Names / Hostnames
    // e.g. server-01, web_node_3, db-primary
    const serverPattern = /\b(?:server|node|host|db|web|app|worker)[-_a-zA-Z0-9]+\b/gi;
    const servers = text.match(serverPattern) || [];

    // Filter server list to avoid overlaps with IDs
    const filteredServers = servers.filter(srv => !ids.includes(srv));

    // 5. Numeric Values (Sizes like 1024MB, ports, codes, generic numbers not in IPs or dates)
    const sizePattern = /\b\d+(?:\.\d+)?\s*(?:KB|MB|GB|TB|B|bytes)\b/gi;
    const portPattern = /\b(?:port\s*|:\s*)(\d{2,5})\b/gi;
    const sizes = text.match(sizePattern) || [];
    
    // Extract port numbers specifically
    const ports = [];
    let match;
    const tempPortPattern = new RegExp(portPattern);
    while ((match = tempPortPattern.exec(text)) !== null) {
      if (match[1]) {
        ports.push(match[1]);
      }
    }

    // Generic numbers
    const genericNumberPattern = /\b\d+(?:\.\d+)?\b/g;
    const allNumbers = text.match(genericNumberPattern) || [];
    // Filter numbers to remove matches that are sub-components of IPs or Timestamps
    const filteredNumbers = allNumbers.filter(num => {
      // Check if this number is a substring of any IP or timestamp or UUID
      const isSub = ips.some(ip => ip.includes(num)) ||
                    uniqueTimestamps.some(ts => ts.includes(num)) ||
                    ids.some(id => id.includes(num));
      return !isSub;
    });

    const numbers = [...new Set([...sizes, ...ports, ...filteredNumbers])];

    // Construct formatted parameter string for embedding
    const parts = [];
    if (ips.length > 0) parts.push(`IPs: ${[...new Set(ips)].join(',')}`);
    if (uniqueTimestamps.length > 0) parts.push(`Timestamps: ${uniqueTimestamps.join(',')}`);
    if (ids.length > 0) parts.push(`IDs: ${[...new Set(ids)].join(',')}`);
    if (filteredServers.length > 0) parts.push(`Servers: ${[...new Set(filteredServers)].join(',')}`);
    if (numbers.length > 0) parts.push(`Metrics: ${numbers.join(',')}`);

    const formattedString = parts.length > 0 ? parts.join(' | ') : 'none';

    return {
      ips: [...new Set(ips)],
      timestamps: uniqueTimestamps,
      ids: [...new Set(ids)],
      servers: [...new Set(filteredServers)],
      numbers,
      formattedString
    };
  }
}

export default new ExtractorService();
