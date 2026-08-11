import networkx as nx
import numpy as np
import torch
from typing import List, Dict, Any, Tuple

class GraphBuilder:
    """
    GraphBuilder converts sequential log events and their embeddings into graph representations.
    - Nodes represent log events (with their semantic embeddings as node features).
    - Edges represent sequential transitions/dependencies between consecutive events.
    - Supports HDFS (block_id grouping), BGL (windowing/session), Thunderbird, OpenStack.
    """

    @staticmethod
    def group_by_metadata(logs: List[Dict[str, Any]], field_key: str) -> Dict[str, List[Dict[str, Any]]]:
        """
        Groups log events by a specific metadata key (e.g., 'block_id', 'request_id').
        """
        grouped = {}
        for log in logs:
            meta = log.get("metadata", {})
            params = log.get("parameters", {})
            params_meta = params.get("metadata", {}) if isinstance(params, dict) else {}
            
            # Lookup in metadata or parameters metadata
            val = meta.get(field_key) or params_meta.get(field_key)
            if not val:
                # Try finding in raw text or parameters for backup
                val = "unknown_session"
            
            if val not in grouped:
                grouped[val] = []
            grouped[val].append(log)
        return grouped

    @staticmethod
    def group_by_sliding_window(logs: List[Dict[str, Any]], window_size: int = 20, step_size: int = 10) -> List[List[Dict[str, Any]]]:
        """
        Groups log events using a sliding window.
        """
        windows = []
        for i in range(0, len(logs) - window_size + 1, step_size):
            windows.append(logs[i : i + window_size])
        if len(logs) < window_size and len(logs) > 0:
            windows.append(logs)
        return windows

    def build_networkx_graph(self, sequence: List[Dict[str, Any]]) -> nx.DiGraph:
        """
        Constructs a NetworkX directed graph from a sequence of logs.
        Each log is connected to the next log in sequence.
        """
        G = nx.DiGraph()
        if not sequence:
            return G

        for i, log in enumerate(sequence):
            node_id = log.get("id", f"log_{i}")
            # Use hybrid embedding or fall back to semantic/mean
            emb = log.get("embeddings", {})
            if isinstance(emb, dict):
                embedding = emb.get("hybrid") or emb.get("semantic") or [0.0] * 768
            else:
                embedding = emb or [0.0] * 768

            G.add_node(
                node_id,
                rawText=log.get("rawText", ""),
                embedding=np.array(embedding, dtype=np.float32),
                timestamp=log.get("timestamp", ""),
                label=1 if log.get("anomaly") or "anomaly" in str(log.get("metadata", {})).lower() else 0
            )

        # Add sequential edges
        for i in range(len(sequence) - 1):
            src = sequence[i].get("id", f"log_{i}")
            dst = sequence[i+1].get("id", f"log_{i+1}")
            G.add_edge(src, dst)

        return G

    def build_pyg_data(self, sequence: List[Dict[str, Any]], embedding_dim: int = 768) -> Tuple[torch.Tensor, torch.Tensor, int]:
        """
        Builds tensors directly for PyTorch Geometric / PyTorch modeling.
        Returns:
            x: Node feature tensor [num_nodes, embedding_dim]
            edge_index: Edge index tensor [2, num_edges]
            label: Sequence-level label (1 if any anomaly in sequence, else 0)
        """
        if not sequence:
            x = torch.zeros((0, embedding_dim), dtype=torch.float32)
            edge_index = torch.zeros((2, 0), dtype=torch.long)
            return x, edge_index, 0

        node_features = []
        node_id_map = {}
        labels = []

        for idx, log in enumerate(sequence):
            emb = log.get("embeddings", {})
            if isinstance(emb, dict):
                # We default to using hybrid (2304 dim) or semantic (768 dim).
                # Ensure dimension matches embedding_dim
                embedding = emb.get("hybrid") or emb.get("semantic")
                if embedding is None:
                    # check if the dict contains keys
                    embedding = next(iter(emb.values())) if emb else [0.0] * embedding_dim
            else:
                embedding = emb
            
            if embedding is None or len(embedding) == 0:
                embedding = [0.0] * embedding_dim
            
            # Truncate or pad to match embedding_dim if necessary
            if len(embedding) > embedding_dim:
                embedding = embedding[:embedding_dim]
            elif len(embedding) < embedding_dim:
                embedding = list(embedding) + [0.0] * (embedding_dim - len(embedding))

            node_features.append(embedding)
            node_id_map[log.get("id", f"log_{idx}")] = idx
            
            is_anomaly = 1 if log.get("anomaly") or "anomaly" in str(log.get("metadata", {})).lower() or "error" in str(log.get("metadata", {})).lower() else 0
            labels.append(is_anomaly)

        x = torch.tensor(node_features, dtype=torch.float32)
        
        # Build edges: sequential connections
        edge_sources = []
        edge_targets = []
        for i in range(len(sequence) - 1):
            edge_sources.append(i)
            edge_targets.append(i + 1)

        edge_index = torch.tensor([edge_sources, edge_targets], dtype=torch.long)
        sequence_label = 1 if any(labels) else 0

        return x, edge_index, sequence_label

    def build_dataset_graphs(self, logs: List[Dict[str, Any]], dataset_type: str = "HDFS", embedding_dim: int = 768) -> List[Dict[str, Any]]:
        """
        Builds graphs for a full list of logs based on dataset type.
        dataset_type can be: HDFS, BGL, Thunderbird, OpenStack.
        """
        sequences = []
        if dataset_type.upper() == "HDFS":
            # HDFS is traditionally grouped by block_id
            grouped = self.group_by_metadata(logs, "block_id")
            for block_id, seq in grouped.items():
                sequences.append(seq)
        elif dataset_type.upper() in ["BGL", "THUNDERBIRD", "OPENSTACK"]:
            # Typically windowing is used for BGL/Thunderbird/OpenStack
            sequences = self.group_by_sliding_window(logs, window_size=20, step_size=10)
        else:
            # Fallback to sliding window
            sequences = self.group_by_sliding_window(logs, window_size=20, step_size=10)

        graph_datasets = []
        for seq in sequences:
            if not seq:
                continue
            x, edge_index, label = self.build_pyg_data(seq, embedding_dim)
            G = self.build_networkx_graph(seq)
            graph_datasets.append({
                "x": x,
                "edge_index": edge_index,
                "label": label,
                "networkx": G,
                "sequence": seq
            })
        return graph_datasets
