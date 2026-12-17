variable "name" {
  description = "Name prefix for load balancer resources (max 26 chars)."
  type        = string
}

variable "vpc_id" {
  description = "VPC the load balancer lives in."
  type        = string
}

variable "subnet_ids" {
  description = "Public subnets (at least two AZs)."
  type        = list(string)
}

variable "ingress_cidrs" {
  description = "IPv4 CIDRs allowed to connect."
  type        = list(string)
}

variable "target_port" {
  description = "Container port of the web gateway (nginx)."
  type        = number
  default     = 8080
}

variable "health_check_path" {
  description = "Target health-check path."
  type        = string
  default     = "/healthz"
}

variable "certificate_arn" {
  description = "ACM certificate ARN. When set, HTTPS on 443 is enabled and HTTP redirects to it."
  type        = string
  default     = null
}

variable "deletion_protection" {
  description = "Enable ALB deletion protection."
  type        = bool
  default     = false
}
