import torch
import numpy as np
from sklearn.metrics import accuracy_score, precision_recall_fscore_support, roc_auc_score, confusion_matrix
from typing import List, Dict, Any
from backend.ai.services.graph_builder import GraphBuilder
from backend.ai.training.trainer import LogAnomalyTrainer

class LogAnomalyEvaluator:
    """
    Evaluates the performance of the trained Hybrid GNN-Transformer model on logs.
    Computes classification metrics, confusion matrix, and generates report.
    """
    def __init__(self, trainer: LogAnomalyTrainer):
        self.trainer = trainer

    def evaluate(self, dataset_type: str = "HDFS") -> Dict[str, Any]:
        """
        Runs evaluation on current dataset inside the vector store.
        """
        # Load and verify models
        checkpoint_loaded = self.trainer.load_checkpoint()
        if not checkpoint_loaded:
            raise RuntimeError("Cannot evaluate. No trained model checkpoint found.")

        logs = self.trainer.load_data()
        if not logs:
            raise ValueError("No logs found to evaluate.")

        builder = GraphBuilder()
        graph_data = builder.build_dataset_graphs(logs, dataset_type, self.trainer.embedding_dim)

        if not graph_data:
            raise ValueError("No sequences could be constructed for evaluation.")

        self.trainer.gnn.eval()
        self.trainer.transformer.eval()
        self.trainer.fusion.eval()
        self.trainer.classifier.eval()

        true_labels = []
        pred_labels = []
        anomaly_scores = []

        with torch.no_grad():
            for sample in graph_data:
                x = sample["x"]
                edge_index = sample["edge_index"]
                label = sample["label"]

                if x.size(0) > 0:
                    gnn_emb = self.trainer.gnn.get_graph_embedding(x, edge_index, pooling="mean")
                    trans_emb = self.trainer.transformer(x.unsqueeze(0))
                else:
                    gnn_emb = torch.zeros((1, self.trainer.d_model), dtype=torch.float32)
                    trans_emb = torch.zeros((1, self.trainer.d_model), dtype=torch.float32)

                fused = self.trainer.fusion(gnn_emb, trans_emb)
                probs = self.trainer.classifier.predict_probability(fused)[0]

                anomaly_prob = float(probs[1].item())
                pred_label = 1 if anomaly_prob > 0.5 else 0

                true_labels.append(label)
                pred_labels.append(pred_label)
                anomaly_scores.append(anomaly_prob)

        # Convert to numpy arrays
        y_true = np.array(true_labels)
        y_pred = np.array(pred_labels)
        y_scores = np.array(anomaly_scores)

        # Calculate metrics
        accuracy = float(accuracy_score(y_true, y_pred))
        
        # Calculate precision, recall, f1
        # Set zero_division=0 to handle cases with no positive predictions/samples
        precision, recall, f1, _ = precision_recall_fscore_support(y_true, y_pred, average='binary', zero_division=0)
        
        # Calculate ROC-AUC (requires at least one positive and one negative sample)
        try:
            roc_auc = float(roc_auc_score(y_true, y_scores))
        except ValueError:
            roc_auc = 1.0 if len(set(y_true)) == 1 else 0.0

        # Confusion Matrix
        cm = confusion_matrix(y_true, y_pred)
        tn, fp, fn, tp = cm.ravel() if cm.size == 4 else (cm.size, 0, 0, 0)

        report = {
            "metrics": {
                "accuracy": accuracy,
                "precision": float(precision),
                "recall": float(recall),
                "f1_score": float(f1),
                "roc_auc": roc_auc
            },
            "confusion_matrix": {
                "true_negatives": int(tn),
                "false_positives": int(fp),
                "false_negatives": int(fn),
                "true_positives": int(tp)
            },
            "dataset_summary": {
                "total_sequences": len(graph_data),
                "anomalous_sequences": int(np.sum(y_true)),
                "normal_sequences": len(graph_data) - int(np.sum(y_true))
            }
        }

        # Save evaluation report to data directory
        report_path = os.path.join(self.trainer.data_dir, "evaluation_report.json")
        with open(report_path, "w") as f:
            json.dump(report, f, indent=2)

        return report
