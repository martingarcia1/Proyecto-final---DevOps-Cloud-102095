variable "cluster_name" {
  description = "Nombre del clúster kind."
  type        = string
}

variable "http_port" {
  description = "Puerto del equipo que recibe el tráfico del Ingress."
  type        = number
}

variable "ingress_node_port" {
  description = "NodePort donde escucha el controlador de Ingress."
  type        = number
  default     = 30080
}

variable "worker_count" {
  description = "Cantidad de nodos worker. Con 0, el control plane también ejecuta la aplicación."
  type        = number
  default     = 0
}

variable "node_image" {
  description = "Imagen de los nodos, fijada por digest."
  type        = string
  default     = "kindest/node:v1.36.4@sha256:099e049362a1526b2db71494e1947aae99bd16290d7c895f2b7ea312e3cbfaed"
}

variable "kubeconfig_path" {
  description = "Ruta donde se escribe el kubeconfig."
  type        = string
}
