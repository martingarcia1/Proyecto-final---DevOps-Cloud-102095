variable "region" {
  description = "Región de AWS."
  type        = string
  default     = "us-east-1"
}

variable "cost_center" {
  description = "Etiqueta para agrupar costos."
  type        = string
  default     = "curso-devops"
}

variable "public_access_cidrs" {
  description = "Rangos autorizados a usar la API del clúster."
  type        = list(string)
}
