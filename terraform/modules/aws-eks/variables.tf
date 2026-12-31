variable "name" {
  description = "Prefijo de los recursos y nombre del clúster."
  type        = string
}

variable "vpc_cidr" {
  description = "Rango de la VPC."
  type        = string
  default     = "10.0.0.0/16"
}

variable "kubernetes_version" {
  description = "Versión de EKS. Confirmar que siga en soporte estándar antes de aplicar."
  type        = string
  default     = "1.35"
}

variable "public_access_cidrs" {
  description = "Rangos autorizados a usar la API pública del clúster."
  type        = list(string)

  validation {
    condition     = length(var.public_access_cidrs) > 0 && !contains(var.public_access_cidrs, "0.0.0.0/0")
    error_message = "Indica rangos concretos: la API no debe quedar abierta a todo Internet."
  }
}

variable "instance_types" {
  description = "Tipos de instancia; ofrecer varios mejora la disponibilidad Spot."
  type        = list(string)
  default     = ["t3.medium", "t3a.medium"]
}

variable "node_scaling" {
  description = "Límites del grupo de nodos."
  type = object({
    min     = number
    desired = number
    max     = number
  })
  default = { min = 1, desired = 2, max = 4 }
}
