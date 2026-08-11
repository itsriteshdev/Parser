import torch
import sys
import os

# Add parent directories to path for imports
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from backend.ai.services.graph_builder import GraphBuilder
from backend.ai.models.graphsage import GraphSAGEModel
from backend.ai.models.transformer_encoder import LogTransformerEncoder
from backend.ai.models.feature_fusion import HybridFeatureFusion
from backend.ai.models.contrastive_loss import ContrastiveLoss
from backend.ai.models.anomaly_head import AnomalyDetectionHead

def run_test():
    print("=== Testing Hybrid GNN-Transformer Components ===")
    
    # Dimensions
    emb_dim = 768
    d_model = 128
    fusion_dim = 128
    
    # 1. Test Mock Log Data
    print("\n1. Generating mock log events...")
    mock_logs = [
        {
            "id": f"log_{i}",
            "rawText": f"Event message type {i} with parameter",
            "timestamp": "2026-07-15T12:00:00Z",
            "embeddings": {
                "hybrid": [0.1 * (i % 3)] * emb_dim
            },
            "metadata": {"block_id": "block_1", "log_level": "INFO"}
        } for i in range(5)
    ]
    # Inject one anomaly log
    mock_logs[4]["metadata"]["log_level"] = "ERROR"
    mock_logs[4]["anomaly"] = True
    print(f"Generated {len(mock_logs)} mock logs.")

    # 2. Test Graph Builder
    print("\n2. Testing GraphBuilder...")
    builder = GraphBuilder()
    graph_datasets = builder.build_dataset_graphs(mock_logs, dataset_type="HDFS", embedding_dim=emb_dim)
    print(f"Constructed {len(graph_datasets)} sequence graph(s).")
    sample = graph_datasets[0]
    print(f"Node feature shape x: {sample['x'].shape}")
    print(f"Edge index shape: {sample['edge_index'].shape}")
    print(f"Label: {sample['label']}")

    # 3. Test GraphSAGE
    print("\n3. Testing GraphSAGE Model...")
    gnn = GraphSAGEModel(in_channels=emb_dim, hidden_channels=d_model, out_channels=d_model)
    gnn_emb = gnn.get_graph_embedding(sample["x"], sample["edge_index"], pooling="mean")
    print(f"GNN Graph Embedding output shape: {gnn_emb.shape}")

    # 4. Test Transformer Encoder
    print("\n4. Testing Transformer Encoder...")
    transformer = LogTransformerEncoder(input_dim=emb_dim, d_model=d_model, pooling="mean")
    # Add batch dimension to x -> [batch, seq, features]
    trans_in = sample["x"].unsqueeze(0)
    trans_emb = transformer(trans_in)
    print(f"Transformer Sequence Embedding output shape: {trans_emb.shape}")

    # 5. Test Hybrid Feature Fusion
    print("\n5. Testing Hybrid Feature Fusion (Attention mode)...")
    fusion = HybridFeatureFusion(gnn_dim=d_model, trans_dim=d_model, fusion_dim=fusion_dim, mode="attention")
    fused_emb = fusion(gnn_emb, trans_emb)
    print(f"Fused Hybrid Embedding shape: {fused_emb.shape}")

    # 6. Test Contrastive Loss
    print("\n6. Testing Configurable Contrastive Loss...")
    contrastive = ContrastiveLoss(loss_type="infonce")
    # Create fake anchor, positive, negative triplets
    a = fused_emb
    p = fused_emb + torch.randn_like(fused_emb) * 0.05
    n = fused_emb + torch.randn_like(fused_emb) * 0.5
    loss_val = contrastive(a, p, n)
    print(f"InfoNCE Loss Value: {loss_val.item():.4f}")

    # 7. Test Anomaly Detection Head
    print("\n7. Testing Anomaly Detection Head...")
    head = AnomalyDetectionHead(fusion_dim=fusion_dim)
    probs = head.predict_probability(fused_emb)
    print(f"Normal Probability: {probs[0][0].item():.4f}")
    print(f"Anomaly Probability: {probs[0][1].item():.4f}")

    print("\n=== All Components Loaded & Verified Successfully! ===")

if __name__ == "__main__":
    run_test()
