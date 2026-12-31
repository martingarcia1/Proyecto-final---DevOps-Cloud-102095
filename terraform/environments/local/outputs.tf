output "cluster_name" {
  value = module.cluster.cluster_name
}

output "kubeconfig_path" {
  value = module.cluster.kubeconfig_path
}

output "app_url" {
  value = "http://localhost:${var.http_port}"
}
