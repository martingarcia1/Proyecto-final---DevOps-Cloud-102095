terraform {
  required_version = ">= 1.10"
  required_providers {
    kind = {
      source  = "tehcyx/kind"
      version = "~> 0.13.0"
    }
  }
}

provider "kind" {}

module "cluster" {
  source = "../../modules/kind-cluster"

  cluster_name    = var.cluster_name
  http_port       = var.http_port
  worker_count    = var.worker_count
  kubeconfig_path = abspath("${path.root}/kubeconfig")
}
