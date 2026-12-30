resource "kind_cluster" "this" {
  name            = var.cluster_name
  node_image      = var.node_image
  kubeconfig_path = var.kubeconfig_path
  wait_for_ready  = true

  kind_config {
    kind        = "Cluster"
    api_version = "kind.x-k8s.io/v1alpha4"

    node {
      role = "control-plane"

      # Con un solo control plane no hay a quién ceder el liderazgo. Desactivar la
      # elección evita reinicios cuando el equipo está lento.
      kubeadm_config_patches = [
        <<-EOT
        kind: ClusterConfiguration
        controllerManager:
          extraArgs:
            - name: leader-elect
              value: "false"
        scheduler:
          extraArgs:
            - name: leader-elect
              value: "false"
        EOT
      ]

      extra_port_mappings {
        container_port = var.ingress_node_port
        host_port      = var.http_port
        listen_address = "127.0.0.1"
      }
    }

    dynamic "node" {
      for_each = range(var.worker_count)
      content {
        role = "worker"
      }
    }
  }
}
