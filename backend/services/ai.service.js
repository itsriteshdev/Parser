import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';

class AIService {
  constructor() {
    this.pythonProcess = null;
    this.aiPort = process.env.AI_PORT || 5000;
    this.apiBase = `http://localhost:${this.aiPort}`;
    this.isStarting = false;
  }

  async startPythonService() {
    if (this.pythonProcess || this.isStarting) {
      return;
    }

    this.isStarting = true;
    console.log('Starting Python AI anomaly detection service...');

    const rootDir = process.cwd();
    const aiDir = path.join(rootDir, 'backend', 'ai');
    
    // Windows virtual env executable path
    let pythonExecutable = path.join(aiDir, 'venv', 'Scripts', 'python.exe');
    if (!fs.existsSync(pythonExecutable)) {
      // Fallback if not using venv
      pythonExecutable = 'python';
      console.warn(`Venv Python not found at ${pythonExecutable}. Falling back to system "python"`);
    }

    const scriptPath = path.join(aiDir, 'main.py');

    const env = {
      ...process.env,
      AI_PORT: this.aiPort.toString(),
      PYTHONPATH: rootDir,
    };

    try {
      this.pythonProcess = spawn(pythonExecutable, [scriptPath], {
        cwd: aiDir,
        env,
        shell: true
      });

      this.pythonProcess.stdout.on('data', (data) => {
        console.log(`[Python AI Service]: ${data.toString().trim()}`);
      });

      this.pythonProcess.stderr.on('data', (data) => {
        console.error(`[Python AI Service Error]: ${data.toString().trim()}`);
      });

      this.pythonProcess.on('close', (code) => {
        console.log(`Python AI service exited with code ${code}`);
        this.pythonProcess = null;
        this.isStarting = false;
      });

      // Wait a moment for uvicorn to bind to port
      await new Promise((resolve) => setTimeout(resolve, 3000));
      console.log(`Python AI service process spawned successfully (Port ${this.aiPort})`);
    } catch (error) {
      console.error('Failed to spawn Python AI service:', error);
      this.pythonProcess = null;
    } finally {
      this.isStarting = false;
    }
  }

  stopPythonService() {
    if (this.pythonProcess) {
      console.log('Stopping Python AI service...');
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', this.pythonProcess.pid, '/f', '/t']);
      } else {
        this.pythonProcess.kill();
      }
      this.pythonProcess = null;
    }
  }

  async callPythonAPI(endpoint, method = 'GET', body = null) {
    // Ensure service is running
    if (!this.pythonProcess) {
      await this.startPythonService();
    }

    const url = `${this.apiBase}${endpoint}`;
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    if (body) {
      options.body = JSON.stringify(body);
    }

    try {
      const response = await fetch(url, options);
      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`AI Service Error (${response.status}): ${errText}`);
      }
      return await response.json();
    } catch (error) {
      console.error(`Error communicating with Python AI service at ${url}:`, error.message);
      throw error;
    }
  }

  async train(config) {
    return this.callPythonAPI('/train', 'POST', config);
  }

  async predict(sequence) {
    return this.callPythonAPI('/predict', 'POST', { sequence });
  }

  async evaluate(datasetType) {
    return this.callPythonAPI('/evaluate', 'POST', datasetType ? { dataset_type: datasetType } : null);
  }

  async getStatus() {
    try {
      return await this.callPythonAPI('/model/status', 'GET');
    } catch (err) {
      return {
        status: 'offline',
        progress: 0,
        message: 'Python AI service is offline or starting up.',
        has_checkpoint: false,
      };
    }
  }
}

export default new AIService();
