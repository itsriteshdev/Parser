import torch
import torch.nn as nn
import torch.nn.functional as F

class HybridFeatureFusion(nn.Module):
    """
    Fuses GraphSAGE embeddings and Transformer sequence embeddings.
    Supports:
    1. Concatenation: Stacks GNN and Transformer features, then projects them.
    2. Attention Fusion: Dynamically computes query/key attention weights to fuse features.
    """
    def __init__(self, gnn_dim: int, trans_dim: int, fusion_dim: int = 128, mode: str = "attention"):
        super(HybridFeatureFusion, self).__init__()
        self.gnn_dim = gnn_dim
        self.trans_dim = trans_dim
        self.fusion_dim = fusion_dim
        self.mode = mode.lower()

        # Concatenation projection
        if self.mode == "concat":
            self.proj = nn.Linear(gnn_dim + trans_dim, fusion_dim)
        
        # Attention fusion projections
        elif self.mode == "attention":
            self.gnn_proj = nn.Linear(gnn_dim, fusion_dim)
            self.trans_proj = nn.Linear(trans_dim, fusion_dim)
            
            # Simple context vector to compute attention weights
            self.attention_weights = nn.Sequential(
                nn.Linear(fusion_dim * 2, 64),
                nn.ReLU(),
                nn.Linear(64, 2)
            )

    def forward(self, gnn_emb: torch.Tensor, trans_emb: torch.Tensor) -> torch.Tensor:
        """
        Fuses GNN and Transformer embeddings.
        gnn_emb: [batch_size, gnn_dim]
        trans_emb: [batch_size, trans_dim]
        """
        if self.mode == "concat":
            concat_emb = torch.cat([gnn_emb, trans_emb], dim=-1)
            fused = self.proj(concat_emb)
            return F.relu(fused)
            
        elif self.mode == "attention":
            # Project both to the target fusion dimension
            g_proj = self.gnn_proj(gnn_emb)      # [batch_size, fusion_dim]
            t_proj = self.trans_proj(trans_emb)  # [batch_size, fusion_dim]
            
            # Concatenate to compute dynamic attention score
            combined = torch.cat([g_proj, t_proj], dim=-1) # [batch_size, fusion_dim * 2]
            attn_scores = self.attention_weights(combined)  # [batch_size, 2]
            attn_weights = F.softmax(attn_scores, dim=-1)   # [batch_size, 2]
            
            # Weighted average based on computed attention weights
            w_gnn = attn_weights[:, 0].unsqueeze(-1)  # [batch_size, 1]
            w_trans = attn_weights[:, 1].unsqueeze(-1) # [batch_size, 1]
            
            fused = w_gnn * g_proj + w_trans * t_proj
            return fused
            
        else:
            raise ValueError(f"Unknown fusion mode: {self.mode}. Choose 'concat' or 'attention'.")
