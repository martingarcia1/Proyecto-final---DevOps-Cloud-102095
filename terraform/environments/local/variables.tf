variable "cluster_name" {
  description = "Nombre del clúster kind."
  type        = string
  default     = "costos"
}

variable "http_port" {
  description = "Puerto local de la aplicación."
  type        = number
  default     = 8080
}
