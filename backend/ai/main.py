import os
import threading
from fastapi import FastAPI, BackgroundTasks, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
import uvicorn
import json

from backend.ai.training.trainer import LogAnomalyTrainer
from backend.ai.evaluation.evaluator import LogAnomalyEvaluator

app = FastAPI(
    title="Parser-Free GNN & Transformer Anomaly Detection Service",
    description="Python service running PyTorch Geometric and Transformer models for Log Anomaly Detection."
)

# Enable CORS for communication from Node backend or frontend dashboard
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configuration loaded from environment variables or defaults
FUSION_MODE = os.getenv("FUSION_MODE", "attention")
LOSS_TYPE = os.getenv("LOSS_TYPE", "infonce")
DATASET_TYPE = os.getenv("DATASET_TYPE", "HDFS")
EPOCHS = int(os.getenv("EPOCHS", "15"))

trainer = LogAnomalyTrainer({
    "fusion_mode": FUSION_MODE,
    "loss_type": LOSS_TYPE,
    "dataset_type": DATASET_TYPE,
    "epochs": EPOCHS
})

# Pydantic schemas for API type safety
class TrainConfig(BaseModel):
    epochs: Optional[int] = EPOCHS
    fusion_mode: Optional[str] = FUSION_MODE
    loss_type: Optional[str] = LOSS_TYPE
    dataset_type: Optional[str] = DATASET_TYPE

class LogEvent(BaseModel):
    id: str
    rawText: str
    embeddings: Dict[str, Any]
    timestamp: Optional[str] = ""
    metadata: Optional[Dict[str, Any]] = None
    parameters: Optional[Dict[str, Any]] = None

class PredictionRequest(BaseModel):
    sequence: List[LogEvent]

def run_training_async(trainer_instance: LogAnomalyTrainer):
    trainer_instance.train_pipeline()

@app.post("/train")
async def start_training(config: Optional[TrainConfig] = None, background_tasks: BackgroundTasks = None):
    """
    Trigger model training pipeline in the background.
    """
    global trainer
    
    # Read status to check if already training
    if trainer.status.get("status") == "training":
        return {"message": "Training is already in progress.", "status": trainer.status}
        
    if config:
        trainer = LogAnomalyTrainer({
            "fusion_mode": config.fusion_mode,
            "loss_type": config.loss_type,
            "dataset_type": config.dataset_type,
            "epochs": config.epochs
        })

    # Run training in background thread
    threading.Thread(target=run_training_async, args=(trainer,)).start()
    
    return {
        "message": "Training pipeline started successfully in background.",
        "status": {
            "status": "training",
            "progress": 0,
            "total_epochs": trainer.epochs
        }
    }

@app.post("/predict")
async def predict_anomaly(payload: PredictionRequest):
    """
    Run sequence anomaly prediction on input log sequence.
    """
    if not trainer.load_checkpoint():
        raise HTTPException(status_code=400, detail="Model checkpoint not found. Please train the model first.")
    
    # Convert Pydantic sequence to list of dicts
    seq_dicts = [item.model_dump() for item in payload.sequence]
    
    try:
        result = trainer.predict_sequence(seq_dicts)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction failed: {str(e)}")

@app.post("/evaluate")
async def evaluate_model(dataset_type: Optional[str] = None):
    """
    Run classification evaluation metrics report.
    """
    target_dataset = dataset_type or trainer.dataset_type
    try:
        evaluator = LogAnomalyEvaluator(trainer)
        report = evaluator.evaluate(target_dataset)
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Evaluation failed: {str(e)}")

@app.get("/model/status")
async def get_model_status():
    """
    Get training status, model details, and checkpoint information.
    """
    has_checkpoint = os.path.exists(trainer.checkpoint_path)
    
    # Load status from disk if saved by training run
    status = trainer.status
    if os.path.exists(trainer.status_path):
        try:
            with open(trainer.status_path, "r") as f:
                status = json.load(f)
        except Exception:
            pass

    # Read evaluation report if exists
    eval_report = None
    report_path = os.path.join(trainer.data_dir, "evaluation_report.json")
    if os.path.exists(report_path):
        try:
            with open(report_path, "r") as f:
                eval_report = json.load(f)
        except Exception:
            pass

    return {
        "status": status.get("status", "idle"),
        "progress": status.get("progress", 0),
        "current_epoch": status.get("current_epoch", 0),
        "total_epochs": status.get("total_epochs", EPOCHS),
        "train_loss": status.get("train_loss", 0.0),
        "message": status.get("message", ""),
        "has_checkpoint": has_checkpoint,
        "fusion_mode": trainer.fusion_mode,
        "loss_type": trainer.loss_type,
        "dataset_type": trainer.dataset_type,
        "evaluation_report": eval_report
    }

if __name__ == "__main__":
    # Get port from environment or run on default 5000
    port = int(os.getenv("AI_PORT", "5000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
