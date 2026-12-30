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

variable "worker_count" {
  description = "Nodos worker adicionales. Con 0, un único nodo ejecuta todo (recomendado con 8 GB de RAM o menos)."
  type        = number
  default     = 0
}
