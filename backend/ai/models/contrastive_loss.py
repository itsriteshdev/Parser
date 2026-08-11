import torch
import torch.nn as nn
import torch.nn.functional as F

class ContrastiveLoss(nn.Module):
    """
    Configurable Contrastive Learning Loss.
    Supports InfoNCE Loss and Triplet Loss to map normal log sequences closer
    and push anomalies far away.
    """
    def __init__(self, loss_type: str = "infonce", temperature: float = 0.07, margin: float = 1.0):
        super(ContrastiveLoss, self).__init__()
        self.loss_type = loss_type.lower()
        self.temperature = temperature
        self.margin = margin
        self.triplet_loss = nn.TripletMarginLoss(margin=margin, p=2)

    def forward(self, anchor: torch.Tensor, positive: torch.Tensor, negative: torch.Tensor) -> torch.Tensor:
        """
        Computes contrastive loss.
        anchor, positive, negative: [batch_size, embedding_dim]
        """
        if self.loss_type == "triplet":
            return self.triplet_loss(anchor, positive, negative)
            
        elif self.loss_type == "infonce":
            # Normalize inputs
            a = F.normalize(anchor, p=2, dim=-1)
            p = F.normalize(positive, p=2, dim=-1)
            n = F.normalize(negative, p=2, dim=-1)
            
            # Positives similarity
            pos_sim = torch.sum(a * p, dim=-1) / self.temperature  # [batch_size]
            
            # Negatives similarity
            neg_sim = torch.sum(a * n, dim=-1) / self.temperature  # [batch_size]
            
            # logits: [batch_size, 2] where column 0 is positive similarity, column 1 is negative similarity
            logits = torch.stack([pos_sim, neg_sim], dim=-1)
            
            # Target is index 0 (positive similarity should be high)
            labels = torch.zeros(a.size(0), dtype=torch.long, device=anchor.device)
            
            return F.cross_entropy(logits, labels)
            
        else:
            raise ValueError(f"Unknown loss type: {self.loss_type}. Choose 'triplet' or 'infonce'.")
