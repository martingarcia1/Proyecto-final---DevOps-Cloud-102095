# Entorno de referencia: se valida en el pipeline, pero no se aplica.
terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.75"
    }
  }

  # Estado remoto con bloqueo. Copiar backend.hcl.example como backend.hcl y ejecutar:
  # terraform init -backend-config=backend.hcl
  backend "s3" {}
}

provider "aws" {
  region = var.region

  default_tags {
    tags = {
      Project     = "costos"
      Environment = "demo"
      ManagedBy   = "terraform"
      CostCenter  = var.cost_center
    }
  }
}

module "eks" {
  source = "../../modules/aws-eks"

  name                = "costos"
  public_access_cidrs = var.public_access_cidrs
}
