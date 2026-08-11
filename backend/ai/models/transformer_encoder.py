import torch
import torch.nn as nn
import math

class PositionalEncoding(nn.Module):
    """
    Standard Positional Encoding for sequence models to retain sequence ordering.
    """
    def __init__(self, d_model: int, max_len: int = 500):
        super(PositionalEncoding, self).__init__()
        pe = torch.zeros(max_len, d_model)
        position = torch.arange(0, max_len, dtype=torch.float).unsqueeze(1)
        div_term = torch.exp(torch.arange(0, d_model, 2).float() * (-math.log(10000.0) / d_model))
        
        pe[:, 0::2] = torch.sin(position * div_term)
        # Handle odd d_model sizes safely
        if d_model % 2 == 0:
            pe[:, 1::2] = torch.cos(position * div_term)
        else:
            pe[:, 1::2] = torch.cos(position * div_term[:d_model//2])
            
        pe = pe.unsqueeze(0)  # Shape: [1, max_len, d_model]
        self.register_buffer('pe', pe)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # x shape: [batch_size, seq_len, d_model]
        x = x + self.pe[:, :x.size(1)]
        return x

class LogTransformerEncoder(nn.Module):
    """
    Transformer Encoder for log sequence modeling.
    Extracts high-level temporal relationships across log sequences.
    """
    def __init__(self, input_dim: int, d_model: int = 128, nhead: int = 4, num_layers: int = 2, dim_feedforward: int = 256, max_len: int = 100, pooling: str = "mean"):
        super(LogTransformerEncoder, self).__init__()
        
        self.input_projection = nn.Linear(input_dim, d_model)
        self.pos_encoder = PositionalEncoding(d_model, max_len=max_len)
        
        encoder_layer = nn.TransformerEncoderLayer(
            d_model=d_model,
            nhead=nhead,
            dim_feedforward=dim_feedforward,
            dropout=0.1,
            batch_first=True
        )
        self.transformer_encoder = nn.TransformerEncoder(encoder_layer, num_layers=num_layers)
        
        self.pooling = pooling
        self.d_model = d_model
        
        # If cls pooling is requested, initialize a learnable CLS token
        if pooling == "cls":
            self.cls_token = nn.Parameter(torch.zeros(1, 1, d_model))

    def forward(self, x: torch.Tensor, mask: torch.Tensor = None) -> torch.Tensor:
        """
        Forward pass.
        Input x: [batch_size, seq_len, input_dim]
        Output: [batch_size, d_model] representation of sequence.
        """
        batch_size = x.size(0)
        
        # Project inputs to d_model
        x = self.input_projection(x)  # [batch_size, seq_len, d_model]
        
        if self.pooling == "cls":
            # Prepend CLS token
            cls_tokens = self.cls_token.expand(batch_size, -1, -1)  # [batch_size, 1, d_model]
            x = torch.cat((cls_tokens, x), dim=1)  # [batch_size, seq_len + 1, d_model]
            
            # Update sequence length for positional encoding
            x = self.pos_encoder(x)
            
            # Pass through Transformer
            # (If masking is used, we'd need to adjust mask dimensions for CLS token)
            out = self.transformer_encoder(x, src_key_padding_mask=mask)
            
            # Extract CLS token output
            return out[:, 0, :]
        else:
            # Mean or Max pooling over sequence length
            x = self.pos_encoder(x)
            out = self.transformer_encoder(x, src_key_padding_mask=mask)  # [batch_size, seq_len, d_model]
            
            if self.pooling == "max":
                pooled = torch.max(out, dim=1)[0]
            else: # default to mean pooling
                if mask is not None:
                    # Apply mask for mean pooling if mask is provided
                    # mask shape: [batch_size, seq_len] with True for padded elements
                    expanded_mask = (~mask).unsqueeze(-1).float()  # True elements become 0, False elements become 1
                    sum_out = torch.sum(out * expanded_mask, dim=1)
                    count = torch.clamp(expanded_mask.sum(dim=1), min=1e-9)
                    pooled = sum_out / count
                else:
                    pooled = torch.mean(out, dim=1)
                    
            return pooled
