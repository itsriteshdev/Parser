import torch
import torch.nn as nn
import torch.nn.functional as F
from torch_geometric.nn import SAGEConv, global_mean_pool, global_max_pool

class GraphSAGEModel(nn.Module):
    """
    GraphSAGE neural network model using PyTorch Geometric SAGEConv.
    Aggregates neighborhood context from consecutive/dependent log events to detect sequential anomalies.
    """
    def __init__(self, in_channels: int, hidden_channels: int, out_channels: int, num_layers: int = 2):
        super(GraphSAGEModel, self).__init__()
        self.convs = nn.ModuleList()
        
        # First layer
        self.convs.append(SAGEConv(in_channels, hidden_channels))
        
        # Hidden layers
        for _ in range(num_layers - 2):
            self.convs.append(SAGEConv(hidden_channels, hidden_channels))
            
        # Final layer
        self.convs.append(SAGEConv(hidden_channels, out_channels))
        
        self.dropout = nn.Dropout(p=0.1)

    def forward(self, x: torch.Tensor, edge_index: torch.Tensor, batch: torch.Tensor = None) -> torch.Tensor:
        """
        Forward pass for node classification or node embeddings extraction.
        x: [num_nodes, in_channels]
        edge_index: [2, num_edges]
        batch: [num_nodes] mapping each node to its graph in the batch.
        """
        for i, conv in enumerate(self.convs):
            x = conv(x, edge_index)
            if i < len(self.convs) - 1:
                x = F.relu(x)
                x = self.dropout(x)
        return x

    def get_graph_embedding(self, x: torch.Tensor, edge_index: torch.Tensor, batch: torch.Tensor = None, pooling: str = "mean") -> torch.Tensor:
        """
        Runs the forward pass and pools node embeddings to return graph-level sequence embeddings.
        Returns:
            graph_emb: [batch_size, out_channels]
        """
        node_embeddings = self.forward(x, edge_index, batch)
        
        if batch is None:
            # If batch is None, assume all nodes belong to a single graph
            batch = torch.zeros(x.size(0), dtype=torch.long, device=x.device)
            
        if pooling == "mean":
            graph_emb = global_mean_pool(node_embeddings, batch)
        elif pooling == "max":
            graph_emb = global_max_pool(node_embeddings, batch)
        elif pooling == "concat":
            mean_emb = global_mean_pool(node_embeddings, batch)
            max_emb = global_max_pool(node_embeddings, batch)
            graph_emb = torch.cat([mean_emb, max_emb], dim=-1)
        else:
            graph_emb = global_mean_pool(node_embeddings, batch)
            
        return graph_emb
