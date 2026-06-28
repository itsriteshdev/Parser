/**
 * AnalyticsEngineService
 * ----------------------
 * Executes direct computations on the indexed documents.
 * Completely bypasses the LLM for all analytical queries.
 *
 * Supported operations:
 *   count, groupBy, aggregate (sum/avg/max/min), filter, columnStats,
 *   frequencyDistribution, topValues, rowSample
 */

class AnalyticsEngineService {
  /**
   * Parse a query and execute the best-matching analytic operation.
   * @param {string} query  - Original user query string
   * @param {object[]} docs - Raw vectorstore documents
   * @param {object|null} summary - Pre-computed dataset summary
   * @returns {{ answer: string, data: any, operation: string }}
   */
  execute(query, docs, summary = null) {
    const q = query.toLowerCase().trim();

    if (docs.length === 0) {
      return {
        answer: 'No documents are indexed yet. Please upload a dataset first.',
        data: null,
        operation: 'none',
      };
    }

    // Extract field values from all docs (parse rawText "key: val | key: val")
    const rows = docs.map((doc) => this._parseRawText(doc.rawText, doc));

    // ── COUNT ─────────────────────────────────────────────────────────────
    if (/\bhow many\b|\bcount\b|\btotal (records?|rows?|entries|lines)\b/.test(q)) {
      const total = docs.length;
      return {
        answer: `There are **${total} records** currently indexed in the dataset.`,
        data: { count: total },
        operation: 'count',
      };
    }

    // ── COLUMN LIST / METADATA ────────────────────────────────────────────
    if (/\bcolumns?\b|\bfields?\b|\bheaders?\b|\bschema\b|\bstructure\b/.test(q)) {
      const cols = this._getColumns(rows);
      return {
        answer: `The dataset has **${cols.length} columns**: ${cols.join(', ')}.`,
        data: { columns: cols },
        operation: 'columnList',
      };
    }

    // ── MOST/LEAST FREQUENT ────────────────────────────────────────────────
    if (/\bmost (frequent|common)\b|\bmost .* (value|category|type)\b/.test(q)) {
      const col = this._guessColumn(q, rows);
      if (col) {
        const dist = this._frequencyDistribution(rows, col);
        const sorted = Object.entries(dist).sort((a, b) => b[1] - a[1]);
        const [topVal, topCount] = sorted[0];
        return {
          answer: `The most frequent **${col}** is **"${topVal}"** with **${topCount} occurrences**.`,
          data: { column: col, distribution: sorted.slice(0, 10) },
          operation: 'mostFrequent',
        };
      }
    }

    if (/\bleast (frequent|common)\b/.test(q)) {
      const col = this._guessColumn(q, rows);
      if (col) {
        const dist = this._frequencyDistribution(rows, col);
        const sorted = Object.entries(dist).sort((a, b) => a[1] - b[1]);
        const [botVal, botCount] = sorted[0];
        return {
          answer: `The least frequent **${col}** is **"${botVal}"** with **${botCount} occurrences**.`,
          data: { column: col, distribution: sorted.slice(0, 10) },
          operation: 'leastFrequent',
        };
      }
    }

    // ── HIGHEST / MAX ──────────────────────────────────────────────────────
    if (/\bhighest\b|\bmax(imum)?\b|\blargest\b|\bgreatest\b/.test(q)) {
      const col = this._guessNumericColumn(q, rows);
      if (col) {
        const values = rows
          .map((r) => ({ val: parseFloat(r[col]), row: r }))
          .filter((x) => !isNaN(x.val));
        values.sort((a, b) => b.val - a.val);
        if (values.length > 0) {
          const best = values[0];
          return {
            answer: `The highest **${col}** is **${best.val}**.`,
            data: { column: col, value: best.val, row: best.row, top5: values.slice(0, 5).map((x) => ({ value: x.val })) },
            operation: 'max',
          };
        }
      }
    }

    // ── LOWEST / MIN ───────────────────────────────────────────────────────
    if (/\blowest\b|\bmin(imum)?\b|\bsmallest\b/.test(q)) {
      const col = this._guessNumericColumn(q, rows);
      if (col) {
        const values = rows
          .map((r) => ({ val: parseFloat(r[col]), row: r }))
          .filter((x) => !isNaN(x.val));
        values.sort((a, b) => a.val - b.val);
        if (values.length > 0) {
          const best = values[0];
          return {
            answer: `The lowest **${col}** is **${best.val}**.`,
            data: { column: col, value: best.val, row: best.row, top5: values.slice(0, 5).map((x) => ({ value: x.val })) },
            operation: 'min',
          };
        }
      }
    }

    // ── AVERAGE ────────────────────────────────────────────────────────────
    if (/\baverage\b|\bavg\b|\bmean\b/.test(q)) {
      const col = this._guessNumericColumn(q, rows);
      if (col) {
        const nums = rows.map((r) => parseFloat(r[col])).filter((v) => !isNaN(v));
        if (nums.length > 0) {
          const avg = (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2);
          return {
            answer: `The average **${col}** across all records is **${avg}**.`,
            data: { column: col, average: parseFloat(avg), count: nums.length },
            operation: 'average',
          };
        }
      }
    }

    // ── SUM / TOTAL ────────────────────────────────────────────────────────
    if (/\bsum\b|\btotal\b/.test(q)) {
      const col = this._guessNumericColumn(q, rows);
      if (col) {
        const nums = rows.map((r) => parseFloat(r[col])).filter((v) => !isNaN(v));
        if (nums.length > 0) {
          const total = nums.reduce((a, b) => a + b, 0).toFixed(2);
          return {
            answer: `The total sum of **${col}** is **${total}**.`,
            data: { column: col, sum: parseFloat(total), count: nums.length },
            operation: 'sum',
          };
        }
      }
    }

    // ── GROUP BY / DISTRIBUTION ────────────────────────────────────────────
    if (/\bgroup by\b|\bdistribution\b|\bbreakdown\b|\bper \w+/.test(q)) {
      const col = this._guessColumn(q, rows);
      if (col) {
        const dist = this._frequencyDistribution(rows, col);
        const sorted = Object.entries(dist).sort((a, b) => b[1] - a[1]).slice(0, 15);
        const formatted = sorted.map(([val, cnt]) => `  • ${val}: ${cnt}`).join('\n');
        return {
          answer: `**Distribution of ${col}** (top values):\n${formatted}`,
          data: { column: col, distribution: sorted },
          operation: 'groupBy',
        };
      }
    }

    // ── TOP N ──────────────────────────────────────────────────────────────
    if (/\btop (\d+)\b/.test(q)) {
      const match = q.match(/\btop (\d+)\b/);
      const n = parseInt(match[1]);
      const col = this._guessNumericColumn(q, rows) || this._guessColumn(q, rows);
      if (col) {
        const values = rows
          .map((r) => ({ val: parseFloat(r[col]) || r[col], row: r }))
          .sort((a, b) => (parseFloat(b.val) - parseFloat(a.val)) || 0)
          .slice(0, n);
        const formatted = values.map((v, i) => `  ${i + 1}. ${v.val}`).join('\n');
        return {
          answer: `**Top ${n} values of ${col}**:\n${formatted}`,
          data: { column: col, values: values.map((v) => v.val) },
          operation: 'topN',
        };
      }
    }

    // ── STATISTICS OVERVIEW ────────────────────────────────────────────────
    if (/\bstatistic(s)?\b|\boverview\b|\bsummary\b/.test(q)) {
      const cols = this._getColumns(rows);
      const statsLines = cols.slice(0, 10).map((col) => {
        const nums = rows.map((r) => parseFloat(r[col])).filter((v) => !isNaN(v));
        if (nums.length > 0) {
          const avg = (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2);
          const max = Math.max(...nums);
          const min = Math.min(...nums);
          return `  **${col}**: min=${min}, max=${max}, avg=${avg}`;
        } else {
          const dist = this._frequencyDistribution(rows, col);
          const top = Object.entries(dist).sort((a, b) => b[1] - a[1])[0];
          return `  **${col}**: ${Object.keys(dist).length} unique values, most common="${top ? top[0] : 'N/A'}"`;
        }
      });
      return {
        answer: `**Dataset Statistics** (${docs.length} records, ${cols.length} columns):\n${statsLines.join('\n')}`,
        data: { totalRecords: docs.length, columns: cols.length },
        operation: 'statistics',
      };
    }

    // ── FALLBACK — generic count ───────────────────────────────────────────
    return {
      answer: `The dataset contains **${docs.length} indexed records**. Try asking: "how many records?", "most frequent Level?", "average Pid?", or "distribution of Component".`,
      data: { count: docs.length },
      operation: 'fallback',
    };
  }

  // ─── Internal Helpers ──────────────────────────────────────────────────────

  /** Parse a rawText string like "key: val | key: val" into an object */
  _parseRawText(rawText, doc) {
    const obj = {};
    if (!rawText) return obj;

    // Try "key: val | key: val" format (CSV rows)
    if (rawText.includes(' | ') && rawText.includes(': ')) {
      rawText.split(' | ').forEach((pair) => {
        const colonIdx = pair.indexOf(': ');
        if (colonIdx !== -1) {
          const key = pair.substring(0, colonIdx).trim();
          const val = pair.substring(colonIdx + 2).trim();
          obj[key] = val;
        }
      });
    } else {
      // TXT file: use sourceFile and content directly
      obj['content'] = rawText;
      obj['sourceFile'] = doc?.sourceFile || '';
    }
    return obj;
  }

  /** Get list of column names across all rows */
  _getColumns(rows) {
    const colSet = new Set();
    rows.slice(0, 20).forEach((row) => Object.keys(row).forEach((k) => colSet.add(k)));
    return [...colSet];
  }

  /** Guess which column the user is referring to from query keywords */
  _guessColumn(query, rows) {
    const cols = this._getColumns(rows);
    // Direct mention: find column name that appears in query
    const q = query.toLowerCase();
    const directMatch = cols.find((c) => q.includes(c.toLowerCase()));
    if (directMatch) return directMatch;
    // Fuzzy: partial substring match
    const fuzzy = cols.find((c) => {
      const words = c.toLowerCase().split(/[\s_-]+/);
      return words.some((w) => w.length > 2 && q.includes(w));
    });
    return fuzzy || null;
  }

  /** Guess which column is numeric and mentioned in the query */
  _guessNumericColumn(query, rows) {
    const cols = this._getColumns(rows);
    const q = query.toLowerCase();
    // First, try direct match with a numeric column
    const numericCols = cols.filter((c) => {
      const vals = rows.slice(0, 20).map((r) => parseFloat(r[c])).filter((v) => !isNaN(v));
      return vals.length > 0;
    });
    const directMatch = numericCols.find((c) => q.includes(c.toLowerCase()));
    if (directMatch) return directMatch;
    // Fuzzy match on numeric columns
    const fuzzy = numericCols.find((c) => {
      const words = c.toLowerCase().split(/[\s_-]+/);
      return words.some((w) => w.length > 2 && q.includes(w));
    });
    return fuzzy || numericCols[0] || null;
  }

  /** Compute frequency distribution for a column */
  _frequencyDistribution(rows, col) {
    const dist = {};
    rows.forEach((row) => {
      const val = row[col] !== undefined ? String(row[col]).trim() : '(empty)';
      dist[val] = (dist[val] || 0) + 1;
    });
    return dist;
  }

  /**
   * Build a structured summary of the entire dataset.
   * Called once after indexing and cached.
   */
  buildSummary(docs) {
    if (docs.length === 0) return null;
    const rows = docs.map((doc) => this._parseRawText(doc.rawText, doc));
    const cols = this._getColumns(rows);

    const columnStats = {};
    cols.forEach((col) => {
      const vals = rows.map((r) => r[col]).filter((v) => v !== undefined && v !== '');
      const nums = vals.map((v) => parseFloat(v)).filter((v) => !isNaN(v));
      if (nums.length > vals.length / 2) {
        // Numeric column
        const sum = nums.reduce((a, b) => a + b, 0);
        columnStats[col] = {
          type: 'numeric',
          count: nums.length,
          min: Math.min(...nums),
          max: Math.max(...nums),
          avg: parseFloat((sum / nums.length).toFixed(2)),
        };
      } else {
        // Categorical column
        const dist = this._frequencyDistribution(rows, col);
        const sorted = Object.entries(dist).sort((a, b) => b[1] - a[1]);
        columnStats[col] = {
          type: 'categorical',
          uniqueValues: Object.keys(dist).length,
          topValues: sorted.slice(0, 5).map(([v, c]) => ({ value: v, count: c })),
        };
      }
    });

    return {
      totalRows: docs.length,
      totalColumns: cols.length,
      columns: cols,
      columnStats,
      generatedAt: new Date().toISOString(),
    };
  }
}

export default new AnalyticsEngineService();
