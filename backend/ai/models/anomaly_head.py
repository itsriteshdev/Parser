import torch
import torch.nn as nn
import torch.nn.functional as F

class AnomalyDetectionHead(nn.Module):
    """
    MLP Classifier head that takes fused hybrid embeddings and predicts 
    whether the sequence is normal or anomalous.
    """
    def __init__(self, fusion_dim: int, hidden_dim: int = 64, dropout_rate: float = 0.1):
        super(AnomalyDetectionHead, self).__init__()
        self.mlp = nn.Sequential(
            nn.Linear(fusion_dim, hidden_dim),
            nn.ReLU(),
            nn.Dropout(p=dropout_rate),
            nn.Linear(hidden_dim, 2)  # 2 classes: 0 = Normal, 1 = Anomaly
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """
        Forward pass.
        Returns:
            logits: [batch_size, 2]
        """
        return self.mlp(x)

    def predict_probability(self, x: torch.Tensor) -> torch.Tensor:
        """
        Computes softmax probabilities.
        Returns:
            probabilities: [batch_size, 2] where column 1 is the anomaly probability score.
        """
        logits = self.forward(x)
        return F.softmax(logits, dim=-1)
