import tokenizerService from './tokenizer.service.js';
import extractorService from './extractor.service.js';
import embeddingService from './embedding.service.js';
import vectorStoreService from './vectorstore.service.js';

async function runTests() {
  console.log('====================================================');
  console.log('        RUNNING BACKEND COMPONENT TESTS');
  console.log('====================================================');

  try {
    // 1. Test Tokenizer Service
    console.log('\n--- 1. Testing Tokenizer & Classifier ---');
    const testLog = '2026-06-27 INFO [server-01] connection from 10.0.0.5:8080 accepted';
    console.log(`Original Text: "${testLog}"`);
    
    const analysis = await tokenizerService.tokenizeAndAnalyze(testLog);
    console.log(`Tokens count: ${analysis.tokens.length}`);
    console.log(`Structure Signature:\n  ${analysis.signature}`);
    
    // Sample a few tokens to verify classification
    const wordTokens = analysis.tokens.filter(t => t.type === 'WORD').map(t => t.token);
    const numTokens = analysis.tokens.filter(t => t.type === 'NUMBER').map(t => t.token);
    const symTokens = analysis.tokens.filter(t => t.type === 'SYMBOL').map(t => t.token);
    
    console.log(`  Sample WORD tokens: ${wordTokens.slice(0, 4).join(', ')}`);
    console.log(`  Sample NUMBER tokens: ${numTokens.slice(0, 4).join(', ')}`);
    console.log(`  Sample SYMBOL tokens: ${symTokens.slice(0, 4).join(', ')}`);

    if (analysis.tokens.length === 0 || !analysis.signature) {
      throw new Error('Tokenizer test failed: empty tokens or signature.');
    }
    console.log('✔ Tokenizer test passed.');

    // 2. Test Extractor Service
    console.log('\n--- 2. Testing Dynamic Parameter Extractor ---');
    const complexLog = 'Error occurred at 2026-06-27T15:30:00.123Z on db_node_4: Failed login for ID usr_9921c from IP 192.168.1.100 on port 5432. File size 45.6MB';
    console.log(`Log string: "${complexLog}"`);
    
    const params = extractorService.extractParameters(complexLog);
    console.log('Extracted Parameters:', JSON.stringify({
      ips: params.ips,
      timestamps: params.timestamps,
      ids: params.ids,
      servers: params.servers,
      numbers: params.numbers
    }, null, 2));
    console.log(`Formatted parameter string for embedding:\n  "${params.formattedString}"`);

    if (params.ips[0] !== '192.168.1.100') throw new Error('IP extraction failed.');
    if (params.timestamps.length === 0) throw new Error('Timestamp extraction failed.');
    if (!params.servers.includes('db_node_4')) throw new Error('Server extraction failed.');
    if (!params.numbers.includes('5432')) throw new Error('Port/Number extraction failed.');
    console.log('✔ Parameter extractor test passed.');

    // 3. Test Embedding Service (Loads model - might take a minute on first run)
    console.log('\n--- 3. Testing Hybrid Embedding Generation (Loads all-MiniLM-L6-v2) ---');
    console.log('This may take some time to download/load the ONNX model...');
    const startTime = Date.now();
    const embeddings = await embeddingService.generateHybridEmbedding(
      testLog,
      analysis.signature,
      params.formattedString
    );
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`Embeddings generated in ${duration}s.`);
    console.log(`Dimensions:`);
    console.log(`  Semantic:  ${embeddings.semantic.length} dims`);
    console.log(`  Structure: ${embeddings.structure.length} dims`);
    console.log(`  Parameter: ${embeddings.parameter.length} dims`);
    console.log(`  Hybrid:    ${embeddings.hybrid.length} dims`);

    const sumSq = embeddings.hybrid.reduce((acc, val) => acc + val * val, 0);
    console.log(`Hybrid normalization check (L2 norm should be ~1.0): ${Math.sqrt(sumSq).toFixed(4)}`);

    if (embeddings.hybrid.length !== 1152) {
      throw new Error(`Embedding size mismatch. Expected 1152, got ${embeddings.hybrid.length}`);
    }
    console.log('✔ Hybrid Embedding test passed.');

    // 4. Test Vector Store Database
    console.log('\n--- 4. Testing In-Memory Vector Store Search ---');
    vectorStoreService.clear();
    
    // Add dummy document
    vectorStoreService.addDocument({
      id: 'doc-1',
      rawText: testLog,
      tokens: analysis.tokens,
      signature: analysis.signature,
      parameters: params,
      embeddings: embeddings,
      sourceFile: 'test.log',
      timestamp: new Date().toISOString()
    });

    console.log(`Vector store document count: ${vectorStoreService.documents.length}`);
    
    // Perform search with exact query
    const results = vectorStoreService.search(embeddings, 1, { semantic: 1.0, structure: 0.0, parameter: 0.0 });
    console.log(`Search result count: ${results.length}`);
    console.log(`Top match weighted score: ${results[0]?.similarities.weighted.toFixed(4)}`);
    console.log(`Top match raw text: "${results[0]?.rawText}"`);

    if (results.length === 0 || results[0].id !== 'doc-1') {
      throw new Error('Vector Store search retrieval failed.');
    }
    console.log('✔ Vector store test passed.');

    console.log('\n====================================================');
    console.log('        ALL BACKEND MODULES VERIFIED SUCCESSFULLY');
    console.log('====================================================');
    process.exit(0);

  } catch (error) {
    console.error('\n❌ TEST SUITE FAILED:', error);
    process.exit(1);
  }
}

runTests();
