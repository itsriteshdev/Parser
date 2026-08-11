import os
import json
import torch
import torch.nn as nn
import torch.optim as optim
import numpy as np
from typing import List, Dict, Any
from backend.ai.services.graph_builder import GraphBuilder
from backend.ai.models.graphsage import GraphSAGEModel
from backend.ai.models.transformer_encoder import LogTransformerEncoder
from backend.ai.models.feature_fusion import HybridFeatureFusion
from backend.ai.models.contrastive_loss import ContrastiveLoss
from backend.ai.models.anomaly_head import AnomalyDetectionHead

class LogAnomalyTrainer:
    """
    Combines GNN and Transformer models to train a hybrid anomaly detection classifier.
    Saves checkpoints and publishes training metrics.
    """
    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}
        self.embedding_dim = self.config.get("embedding_dim", 768) # Xenova/bge-base-en-v1.5
        self.d_model = self.config.get("d_model", 128)
        self.fusion_dim = self.config.get("fusion_dim", 128)
        self.epochs = self.config.get("epochs", 15)
        self.lr = self.config.get("lr", 0.001)
        self.batch_size = self.config.get("batch_size", 16)
        self.fusion_mode = self.config.get("fusion_mode", "attention")
        self.loss_type = self.config.get("loss_type", "infonce")
        self.dataset_type = self.config.get("dataset_type", "HDFS")
        
        # Files paths
        self.data_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data"))
        self.vectorstore_path = os.path.join(self.data_dir, "vectorstore.json")
        self.checkpoint_path = os.path.join(self.data_dir, "model_checkpoint.pt")
        self.status_path = os.path.join(self.data_dir, "training_status.json")
        
        os.makedirs(self.data_dir, exist_ok=True)
        
        # Initialize models
        self.gnn = GraphSAGEModel(in_channels=self.embedding_dim, hidden_channels=self.d_model, out_channels=self.d_model)
        self.transformer = LogTransformerEncoder(input_dim=self.embedding_dim, d_model=self.d_model, pooling="mean")
        self.fusion = HybridFeatureFusion(gnn_dim=self.d_model, trans_dim=self.d_model, fusion_dim=self.fusion_dim, mode=self.fusion_mode)
        self.classifier = AnomalyDetectionHead(fusion_dim=self.fusion_dim)
        self.contrastive = ContrastiveLoss(loss_type=self.loss_type)
        
        self.optimizer = optim.Adam(
            list(self.gnn.parameters()) + 
            list(self.transformer.parameters()) + 
            list(self.fusion.parameters()) + 
            list(self.classifier.parameters()),
            lr=self.lr
        )
        self.criterion = nn.CrossEntropyLoss()
        
        self.status = {
            "status": "idle",
            "progress": 0,
            "current_epoch": 0,
            "total_epochs": self.epochs,
            "train_loss": 0.0,
            "val_loss": 0.0,
            "message": "Model not trained yet."
        }
        self.save_status()

    def save_status(self):
        try:
            with open(self.status_path, "w") as f:
                json.dump(self.status, f, indent=2)
        except Exception as e:
            print(f"Error saving status: {e}")

    def update_status(self, **kwargs):
        self.status.update(kwargs)
        self.save_status()

    def load_data(self) -> List[Dict[str, Any]]:
        """Loads logs from vectorstore.json"""
        if not os.path.exists(self.vectorstore_path):
            raise FileNotFoundError(f"Vector store not found at {self.vectorstore_path}. Please upload logs first.")
        with open(self.vectorstore_path, "r", encoding="utf-8") as f:
            return json.load(f)

    def select_contrastive_triplet(self, fused_embeddings: torch.Tensor, labels: torch.Tensor):
        """
        Simple sampler to select Anchor (Normal), Positive (Normal), and Negative (Anomaly)
        for contrastive learning.
        """
        batch_size = fused_embeddings.size(0)
        anchors = []
        positives = []
        negatives = []

        normal_indices = (labels == 0).nonzero(as_tuple=True)[0]
        anomaly_indices = (labels == 1).nonzero(as_tuple=True)[0]

        # Fallback if we do not have enough labels of one class
        for i in range(batch_size):
            anchor = fused_embeddings[i]
            
            # Find positive
            if labels[i] == 0 and len(normal_indices) > 1:
                # Random different normal sample
                pos_idx = normal_indices[torch.randint(0, len(normal_indices), (1,)).item()]
                pos = fused_embeddings[pos_idx]
            elif labels[i] == 1 and len(anomaly_indices) > 1:
                pos_idx = anomaly_indices[torch.randint(0, len(anomaly_indices), (1,)).item()]
                pos = fused_embeddings[pos_idx]
            else:
                # Perturb anchor slightly as positive fallback
                pos = anchor + torch.randn_like(anchor) * 0.05
                
            # Find negative
            if labels[i] == 0 and len(anomaly_indices) > 0:
                neg_idx = anomaly_indices[torch.randint(0, len(anomaly_indices), (1,)).item()]
                neg = fused_embeddings[neg_idx]
            elif labels[i] == 1 and len(normal_indices) > 0:
                neg_idx = normal_indices[torch.randint(0, len(normal_indices), (1,)).item()]
                neg = fused_embeddings[neg_idx]
            else:
                # Perturb anchor strongly as negative fallback
                neg = anchor + torch.randn_like(anchor) * 0.5

            anchors.append(anchor)
            positives.append(pos)
            negatives.append(neg)

        return torch.stack(anchors), torch.stack(positives), torch.stack(negatives)

    def train_pipeline(self):
        """
        Executes the full training loop.
        """
        self.update_status(status="training", progress=5, message="Loading dataset from vector store...")
        
        try:
            logs = self.load_data()
            if not logs:
                raise ValueError("Vector store is empty. No logs to train on.")
                
            self.update_status(progress=15, message="Constructing sequences and graph structures...")
            
            # Build graphs/sequences
            builder = GraphBuilder()
            graph_data = builder.build_dataset_graphs(logs, self.dataset_type, self.embedding_dim)
            
            if not graph_data:
                raise ValueError("Failed to construct any valid sequences/graphs from the logs.")

            self.update_status(progress=25, message=f"Constructed {len(graph_data)} sequences. Starting training...")

            for epoch in range(1, self.epochs + 1):
                self.gnn.train()
                self.transformer.train()
                self.fusion.train()
                self.classifier.train()

                epoch_losses = []
                
                # Shuffle data
                np.random.shuffle(graph_data)
                
                # Mini-batch processing
                for b_start in range(0, len(graph_data), self.batch_size):
                    batch_samples = graph_data[b_start : b_start + self.batch_size]
                    
                    self.optimizer.zero_grad()
                    
                    batch_gnn_embs = []
                    batch_trans_embs = []
                    batch_labels = []

                    # Process each sequence in the batch
                    for sample in batch_samples:
                        x = sample["x"]
                        edge_index = sample["edge_index"]
                        label = sample["label"]
                        
                        # GraphSAGE embedding
                        if x.size(0) > 0:
                            gnn_emb = self.gnn.get_graph_embedding(x, edge_index, pooling="mean")
                        else:
                            gnn_emb = torch.zeros((1, self.d_model), dtype=torch.float32)
                            
                        # Transformer sequence embedding
                        # Input to transformer: [1, seq_len, input_dim]
                        trans_in = x.unsqueeze(0)
                        if trans_in.size(1) > 0:
                            trans_emb = self.transformer(trans_in)
                        else:
                            trans_emb = torch.zeros((1, self.d_model), dtype=torch.float32)

                        batch_gnn_embs.append(gnn_emb.squeeze(0))
                        batch_trans_embs.append(trans_emb.squeeze(0))
                        batch_labels.append(label)

                    gnn_t = torch.stack(batch_gnn_embs)
                    trans_t = torch.stack(batch_trans_embs)
                    labels_t = torch.tensor(batch_labels, dtype=torch.long)

                    # Hybrid Feature Fusion
                    fused_embs = self.fusion(gnn_t, trans_t)
                    
                    # Contrastive loss
                    anchors, positives, negatives = self.select_contrastive_triplet(fused_embs, labels_t)
                    contrast_loss = self.contrastive(anchors, positives, negatives)

                    # Classification loss
                    logits = self.classifier(fused_embs)
                    class_loss = self.criterion(logits, labels_t)

                    # Joint multi-task loss
                    loss = class_loss + 0.3 * contrast_loss
                    loss.backward()
                    
                    self.optimizer.step()
                    epoch_losses.append(loss.item())

                mean_loss = float(np.mean(epoch_losses))
                progress = int(25 + (epoch / self.epochs) * 70)
                self.update_status(
                    current_epoch=epoch,
                    progress=progress,
                    train_loss=mean_loss,
                    message=f"Epoch {epoch}/{self.epochs} complete. Loss: {mean_loss:.4f}"
                )

            # Save check-point
            checkpoint = {
                "gnn_state_dict": self.gnn.state_dict(),
                "transformer_state_dict": self.transformer.state_dict(),
                "fusion_state_dict": self.fusion.state_dict(),
                "classifier_state_dict": self.classifier.state_dict(),
                "optimizer_state_dict": self.optimizer.state_dict(),
                "config": self.config
            }
            torch.save(checkpoint, self.checkpoint_path)
            
            self.update_status(
                status="ready",
                progress=100,
                message="Training completed successfully and model checkpoint saved."
            )
            return True
            
        except Exception as e:
            import traceback
            error_msg = f"Training failed: {str(e)}\n{traceback.format_exc()}"
            print(error_msg)
            self.update_status(
                status="failed",
                message=f"Training failed: {str(e)}"
            )
            return False

    def load_checkpoint(self) -> bool:
        """Loads model weights from checkpoint if available"""
        if not os.path.exists(self.checkpoint_path):
            return False
        try:
            checkpoint = torch.load(self.checkpoint_path, map_location=torch.device('cpu'))
            self.gnn.load_state_dict(checkpoint["gnn_state_dict"])
            self.transformer.load_state_dict(checkpoint["transformer_state_dict"])
            self.fusion.load_state_dict(checkpoint["fusion_state_dict"])
            self.classifier.load_state_dict(checkpoint["classifier_state_dict"])
            return True
        except Exception as e:
            print(f"Error loading checkpoint: {e}")
            return False

    def predict_sequence(self, sequence: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Predicts anomaly probability for a log sequence.
        """
        self.gnn.eval()
        self.transformer.eval()
        self.fusion.eval()
        self.classifier.eval()

        builder = GraphBuilder()
        x, edge_index, _ = builder.build_pyg_data(sequence, self.embedding_dim)

        with torch.no_grad():
            if x.size(0) > 0:
                gnn_emb = self.gnn.get_graph_embedding(x, edge_index, pooling="mean")
                trans_emb = self.transformer(x.unsqueeze(0))
            else:
                gnn_emb = torch.zeros((1, self.d_model), dtype=torch.float32)
                trans_emb = torch.zeros((1, self.d_model), dtype=torch.float32)

            fused = self.fusion(gnn_emb, trans_emb)
            probabilities = self.classifier.predict_probability(fused)[0]
            
            normal_score = float(probabilities[0].item())
            anomaly_score = float(probabilities[1].item())

        return {
            "prediction": "anomaly" if anomaly_score > 0.5 else "normal",
            "anomaly_probability": anomaly_score,
            "confidence_score": max(normal_score, anomaly_score),
            "fused_embedding": fused.squeeze(0).tolist()
        }
