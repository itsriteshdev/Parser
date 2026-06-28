import fs from 'fs';
import path from 'path';
import bm25Service from './bm25.service.js';
import metadataExtractorService from './metadataExtractor.service.js';

class VectorStoreService {
  constructor() {
    this.documents = [];
    this.dbPath = path.join(process.cwd(), 'data', 'vectorstore.json');
    this.summaryPath = path.join(process.cwd(), 'data', 'summary.json');
    this.datasetSummary = null;

    this.embeddingCache = new Map();
    this.queryCache = new Map();
    this.queryCacheMaxSize = 50;

    this.ensureDataDir();
  }

  ensureDataDir() {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  getCachedEmbedding(text) {
    return this.embeddingCache.get(text) || null;
  }

  setCachedEmbedding(text, vector) {
    if (this.embeddingCache.size >= 2000) {
      const firstKey = this.embeddingCache.keys().next().value;
      this.embeddingCache.delete(firstKey);
    }
    this.embeddingCache.set(text, vector);
  }

  async load() {
    try {
      if (fs.existsSync(this.dbPath)) {
        const fileContent = fs.readFileSync(this.dbPath, 'utf-8');
        this.documents = JSON.parse(fileContent);
        console.log(`Loaded ${this.documents.length} records from vector store.`);
        
        bm25Service.clear();
        this.documents.forEach(doc => {
          bm25Service.addDocument(doc.id, `${doc.rawText} ${doc.parameters?.formattedString || ''}`);
        });
      } else {
        this.documents = [];
      }

      if (fs.existsSync(this.summaryPath)) {
        this.datasetSummary = JSON.parse(fs.readFileSync(this.summaryPath, 'utf-8'));
      }
    } catch (error) {
      console.error('Error loading vector store:', error);
      this.documents = [];
    }
  }

  async save() {
    try {
      this.ensureDataDir();
      fs.writeFileSync(this.dbPath, JSON.stringify(this.documents, null, 2), 'utf-8');
      if (this.datasetSummary) {
        fs.writeFileSync(this.summaryPath, JSON.stringify(this.datasetSummary, null, 2), 'utf-8');
      }
    } catch (error) {
      console.error('Error saving vector store:', error);
      throw error;
    }
  }

  clear() {
    this.documents = [];
    this.datasetSummary = null;
    this.embeddingCache.clear();
    this.queryCache.clear();
    bm25Service.clear();
    [this.dbPath, this.summaryPath].forEach((p) => {
      if (fs.existsSync(p)) {
        try { fs.unlinkSync(p); } catch (err) {}
      }
    });
  }

  addDocument(doc) {
    // Extract deep log metadata
    const extractedMeta = metadataExtractorService.extract(doc.rawText);
    doc.metadata = extractedMeta;

    this.documents.push(doc);
    bm25Service.addDocument(doc.id, `${doc.rawText} ${doc.parameters?.formattedString || ''}`);
  }

  cosineSimilarity(vecA, vecB) {
    if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
    let dot = 0;
    for (let i = 0; i < vecA.length; i++) dot += vecA[i] * vecB[i];
    return dot;
  }

  computeScore(queryEmbeddings, doc, weights) {
    const semSim = this.cosineSimilarity(queryEmbeddings.semantic, doc.embeddings.semantic);
    const strSim = this.cosineSimilarity(queryEmbeddings.structure, doc.embeddings.structure);
    const paramSim = this.cosineSimilarity(queryEmbeddings.parameter, doc.embeddings.parameter);

    const totalWeight = weights.semantic + weights.structure + weights.parameter;
    const weightedSim = totalWeight > 0
      ? (weights.semantic * semSim + weights.structure * strSim + weights.parameter * paramSim) / totalWeight
      : semSim;

    return { semSim, strSim, paramSim, weightedSim };
  }

  /**
   * Search candidates with Metadata Pre-filtering (Exact Categorical Filtering)
   */
  search(
    queryEmbeddings,
    topK = 20,
    weights = { semantic: 0.5, structure: 0.3, parameter: 0.2 },
    queryText = '',
    parsedFilters = {}
  ) {
    let candidateDocs = this.documents;

    // ── METADATA PRE-FILTERING ────────────────────────────────────────────────
    if (parsedFilters && Object.keys(parsedFilters).length > 0) {
      const filtered = candidateDocs.filter((doc) => {
        const meta = doc.metadata || {};
        const paramsMeta = doc.parameters?.metadata || {};

        if (parsedFilters.log_level) {
          const docLevel = meta.log_level || paramsMeta.level;
          if (docLevel && docLevel.toUpperCase() !== parsedFilters.log_level.toUpperCase()) return false;
        }

        if (parsedFilters.component) {
          const docComp = meta.component || paramsMeta.component;
          if (docComp && !docComp.toLowerCase().includes(parsedFilters.component.toLowerCase())) return false;
        }

        if (parsedFilters.block_id) {
          const docBlock = meta.block_id || paramsMeta.blockId;
          if (docBlock && !docBlock.toLowerCase().includes(parsedFilters.block_id.toLowerCase())) return false;
        }

        return true;
      });

      if (filtered.length > 0) {
        candidateDocs = filtered;
      }
    }

    // ── DENSE VECTOR RANKING ─────────────────────────────────────────────────
    const results = candidateDocs.map((doc) => {
      const scores = this.computeScore(queryEmbeddings, doc, weights);
      const bm25Score = bm25Service.search(queryText, 1).get(doc.id) || 0;

      return {
        id: doc.id,
        rawText: doc.rawText,
        tokens: doc.tokens,
        signature: doc.signature,
        parameters: doc.parameters,
        metadata: doc.metadata,
        sourceFile: doc.sourceFile,
        similarities: {
          semantic: scores.semSim,
          structure: scores.strSim,
          parameter: scores.paramSim,
          weighted: scores.weightedSim,
          bm25: bm25Score,
        },
      };
    });

    results.sort((a, b) => b.similarities.weighted - a.similarities.weighted);
    return results.slice(0, topK);
  }

  setSummary(summary) { this.datasetSummary = summary; }
  getSummary() { return this.datasetSummary; }
  getStats() {
    return {
      totalDocuments: this.documents.length,
      embeddingDimensions: { semantic: 768, structure: 768, parameter: 768, hybrid: 2304 },
      tokenDistribution: { WORD: 0, NUMBER: 0, SYMBOL: 0 },
      filesIndexed: [...new Set(this.documents.map((d) => d.sourceFile))],
    };
  }
}

export default new VectorStoreService();
