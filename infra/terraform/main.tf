# Meetly on AWS: VPC → ALB (HTTP/HTTPS, WebSockets) → ECS Fargate task (nginx + API),
# images in ECR, logs in CloudWatch, TURN secret in Secrets Manager.
#
#   AWS Emulator:  pnpm emulator:up && pnpm tf:emulator apply
#   Real AWS:      see "Deploying to AWS with Terraform" in README.md

locals {
  name       = "${var.project}-${var.environment}"
  api_image  = coalesce(var.api_image, "${module.ecr.repository_urls["api"]}:${var.image_tag}")
  web_image  = coalesce(var.web_image, "${module.ecr.repository_urls["web"]}:${var.image_tag}")
  public_url = coalesce(var.public_url, "${module.alb.scheme}://${module.alb.dns_name}")
  use_turn   = var.app_config.turn_urls != ""
}

module "network" {
  source = "./modules/network"

  name               = local.name
  vpc_cidr           = var.vpc_cidr
  az_count           = var.az_count
  enable_nat_gateway = var.enable_nat_gateway
}

module "ecr" {
  source = "./modules/ecr"

  name         = var.project
  force_delete = var.ecr_force_delete
}

module "alb" {
  source = "./modules/alb"

  name                = local.name
  vpc_id              = module.network.vpc_id
  subnet_ids          = module.network.public_subnet_ids
  ingress_cidrs       = var.alb_ingress_cidrs
  certificate_arn     = var.certificate_arn
  deletion_protection = var.enable_deletion_protection
}

resource "aws_secretsmanager_secret" "turn_credential" {
  count = local.use_turn ? 1 : 0

  name                    = "${local.name}/turn-credential"
  description             = "Meetly TURN relay credential"
  recovery_window_in_days = 7
}

resource "aws_secretsmanager_secret_version" "turn_credential" {
  count = local.use_turn ? 1 : 0

  secret_id     = aws_secretsmanager_secret.turn_credential[0].id
  secret_string = var.turn_credential
}

module "ecs" {
  source = "./modules/ecs"

  name                  = local.name
  aws_region            = var.aws_region
  vpc_id                = module.network.vpc_id
  subnet_ids            = module.network.task_subnet_ids
  assign_public_ip      = !var.enable_nat_gateway
  alb_security_group_id = module.alb.security_group_id
  target_group_arn      = module.alb.target_group_arn

  api_image           = local.api_image
  web_image           = local.web_image
  ecr_repository_arns = values(module.ecr.repository_arns)

  cpu_architecture      = var.cpu_architecture
  task_cpu              = var.task_cpu
  task_memory           = var.task_memory
  desired_count         = var.desired_count
  wait_for_steady_state = var.wait_for_steady_state
  log_retention_days    = var.log_retention_days

  api_environment = {
    NODE_ENV              = "production"
    CORS_ORIGINS          = local.public_url
    MAX_PARTICIPANTS      = tostring(var.app_config.max_participants)
    ROOM_TTL_MINUTES      = tostring(var.app_config.room_ttl_minutes)
    CHAT_HISTORY_LIMIT    = tostring(var.app_config.chat_history_limit)
    RATE_LIMIT_PER_MINUTE = tostring(var.app_config.rate_limit_per_minute)
    STUN_URLS             = var.app_config.stun_urls
    TURN_URLS             = var.app_config.turn_urls
    TURN_USERNAME         = var.app_config.turn_username
    SWAGGER_ENABLED       = tostring(var.app_config.swagger_enabled)
    LOG_LEVEL             = var.app_config.log_level
  }

  api_secrets = local.use_turn ? { TURN_CREDENTIAL = aws_secretsmanager_secret.turn_credential[0].arn } : {}
}
