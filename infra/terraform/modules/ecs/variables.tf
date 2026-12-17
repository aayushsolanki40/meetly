variable "name" {
  description = "Name prefix for ECS resources."
  type        = string
}

variable "aws_region" {
  description = "Region (for the awslogs driver)."
  type        = string
}

variable "vpc_id" {
  description = "VPC of the tasks."
  type        = string
}

variable "subnet_ids" {
  description = "Subnets the tasks run in."
  type        = list(string)
}

variable "assign_public_ip" {
  description = "Give tasks a public IP (needed in public subnets without NAT)."
  type        = bool
}

variable "alb_security_group_id" {
  description = "Security group of the load balancer allowed to reach the tasks."
  type        = string
}

variable "target_group_arn" {
  description = "Target group the web container registers with."
  type        = string
}

variable "api_image" {
  description = "Full image reference for the API container."
  type        = string
}

variable "web_image" {
  description = "Full image reference for the web (nginx) container."
  type        = string
}

variable "ecr_repository_arns" {
  description = "ECR repositories the execution role may pull from."
  type        = list(string)
}

variable "cpu_architecture" {
  description = "ARM64 or X86_64."
  type        = string
}

variable "task_cpu" {
  description = "Task CPU units."
  type        = number
}

variable "task_memory" {
  description = "Task memory (MiB)."
  type        = number
}

variable "desired_count" {
  description = "Number of tasks (0 or 1)."
  type        = number
}

variable "wait_for_steady_state" {
  description = "Wait for the service to stabilise during apply."
  type        = bool
}

variable "log_retention_days" {
  description = "CloudWatch Logs retention."
  type        = number
}

variable "api_environment" {
  description = "Plain environment variables for the API container."
  type        = map(string)
}

variable "api_secrets" {
  description = "Map of env var name → Secrets Manager secret ARN injected into the API container."
  type        = map(string)
  default     = {}
}
