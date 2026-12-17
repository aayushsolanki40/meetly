# ── Target ──────────────────────────────────────────────────────────────────
variable "project" {
  description = "Project name, used as a prefix for every resource."
  type        = string
  default     = "meetly"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,20}$", var.project))
    error_message = "project must be 2-21 chars of lowercase letters, digits or dashes."
  }
}

variable "environment" {
  description = "Deployment environment name (dev, staging, prod, emulator…)."
  type        = string
  default     = "dev"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,15}$", var.environment))
    error_message = "environment must be 2-16 chars of lowercase letters, digits or dashes."
  }
}

variable "aws_region" {
  description = "AWS region to deploy into."
  type        = string
  default     = "us-east-1"
}

variable "aws_endpoint_url" {
  description = "Custom AWS API endpoint (the AWS Emulator, e.g. https://127.0.0.1:9297). null = real AWS."
  type        = string
  default     = null
}

variable "aws_ca_bundle" {
  description = "PEM CA bundle that signs aws_endpoint_url's certificate (the emulator's ca.pem)."
  type        = string
  default     = null
}

variable "extra_tags" {
  description = "Additional tags applied to every resource."
  type        = map(string)
  default     = {}
}

# ── Network ─────────────────────────────────────────────────────────────────
variable "vpc_cidr" {
  description = "CIDR block of the VPC."
  type        = string
  default     = "10.40.0.0/16"

  validation {
    condition     = can(cidrhost(var.vpc_cidr, 0)) && tonumber(split("/", var.vpc_cidr)[1]) <= 20
    error_message = "vpc_cidr must be a valid IPv4 CIDR of /20 or larger."
  }
}

variable "az_count" {
  description = "Number of availability zones to spread subnets across (ALBs need at least 2)."
  type        = number
  default     = 2

  validation {
    condition     = var.az_count >= 2 && var.az_count <= 4
    error_message = "az_count must be between 2 and 4."
  }
}

variable "enable_nat_gateway" {
  description = "Run tasks in private subnets behind a NAT gateway. false = public subnets with public IPs (cheaper, dev only)."
  type        = bool
  default     = true
}

variable "alb_ingress_cidrs" {
  description = "IPv4 CIDRs allowed to reach the load balancer."
  type        = list(string)
  default     = ["0.0.0.0/0"]
}

# ── Load balancer ───────────────────────────────────────────────────────────
variable "certificate_arn" {
  description = "ACM certificate ARN for HTTPS. Browsers only allow camera/microphone on HTTPS, so set this for any real deployment."
  type        = string
  default     = null
}

variable "public_url" {
  description = "Public origin users open (e.g. https://meet.example.com). Defaults to the ALB DNS name."
  type        = string
  default     = null
}

variable "enable_deletion_protection" {
  description = "Protect the ALB from accidental deletion."
  type        = bool
  default     = false
}

# ── Containers ──────────────────────────────────────────────────────────────
variable "image_tag" {
  description = "Image tag deployed for both meetly-api and meetly-web."
  type        = string
  default     = "1.0.0"
}

variable "api_image" {
  description = "Override the full API image reference (defaults to <ECR repo>:<image_tag>)."
  type        = string
  default     = null
}

variable "web_image" {
  description = "Override the full web image reference (defaults to <ECR repo>:<image_tag>)."
  type        = string
  default     = null
}

variable "cpu_architecture" {
  description = "Fargate CPU architecture; must match the images (ARM64 = Graviton)."
  type        = string
  default     = "ARM64"

  validation {
    condition     = contains(["ARM64", "X86_64"], var.cpu_architecture)
    error_message = "cpu_architecture must be ARM64 or X86_64."
  }
}

variable "task_cpu" {
  description = "Fargate task CPU units (shared by the api and web containers)."
  type        = number
  default     = 512
}

variable "task_memory" {
  description = "Fargate task memory in MiB."
  type        = number
  default     = 1024
}

variable "desired_count" {
  description = "Number of tasks. Meetly keeps meetings in memory, so it must be 0 or 1 until a shared Socket.IO adapter (e.g. Redis) is added."
  type        = number
  default     = 1

  validation {
    condition     = contains([0, 1], var.desired_count)
    error_message = "desired_count must be 0 or 1: meetings live in process memory and cannot be split across tasks."
  }
}

variable "wait_for_steady_state" {
  description = "Block terraform apply until the ECS service is stable. Keep false on the AWS Emulator, which never runs containers."
  type        = bool
  default     = false
}

variable "log_retention_days" {
  description = "CloudWatch Logs retention for container logs."
  type        = number
  default     = 30
}

variable "ecr_force_delete" {
  description = "Allow destroying ECR repositories that still contain images."
  type        = bool
  default     = false
}

# ── Application settings (see the configuration table in README.md) ────────
variable "app_config" {
  description = "Non-secret Meetly API settings."
  type = object({
    max_participants      = optional(number, 8)
    room_ttl_minutes      = optional(number, 1440)
    chat_history_limit    = optional(number, 200)
    rate_limit_per_minute = optional(number, 300)
    stun_urls             = optional(string, "stun:stun.l.google.com:19302")
    turn_urls             = optional(string, "")
    turn_username         = optional(string, "")
    swagger_enabled       = optional(bool, false)
    log_level             = optional(string, "log")
  })
  default = {}
}

variable "turn_credential" {
  description = "TURN shared secret. Stored in AWS Secrets Manager and injected into the task; never in the task definition."
  type        = string
  default     = ""
  sensitive   = true
}
