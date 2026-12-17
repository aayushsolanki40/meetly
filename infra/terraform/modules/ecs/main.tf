# One Fargate task = nginx gateway (web, :8080) + NestJS API (:3000) side by side.
# They share the task's network namespace, so nginx proxies to 127.0.0.1:3000.
# Both containers run read-only, as non-root, with all Linux capabilities dropped.

locals {
  api_port  = 3000
  web_port  = 8080
  log_group = "/ecs/${var.name}"

  log_config = {
    logDriver = "awslogs"
    options = {
      awslogs-group         = local.log_group
      awslogs-region        = var.aws_region
      awslogs-stream-prefix = "meetly"
    }
  }

  hardening = {
    readonlyRootFilesystem = true
    linuxParameters        = { capabilities = { drop = ["ALL"] }, initProcessEnabled = false }
  }
}

# ── Logs ────────────────────────────────────────────────────────────────────
resource "aws_cloudwatch_log_group" "this" {
  name              = local.log_group
  retention_in_days = var.log_retention_days
}

# ── IAM ─────────────────────────────────────────────────────────────────────
data "aws_iam_policy_document" "ecs_tasks_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

# Execution role: used by the ECS agent to pull images, write logs and read secrets.
resource "aws_iam_role" "execution" {
  name               = "${var.name}-task-execution"
  assume_role_policy = data.aws_iam_policy_document.ecs_tasks_assume.json
}

data "aws_iam_policy_document" "execution" {
  statement {
    sid       = "EcrAuth"
    actions   = ["ecr:GetAuthorizationToken"]
    resources = ["*"]
  }

  statement {
    sid       = "EcrPull"
    actions   = ["ecr:BatchCheckLayerAvailability", "ecr:GetDownloadUrlForLayer", "ecr:BatchGetImage"]
    resources = var.ecr_repository_arns
  }

  statement {
    sid       = "Logs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.this.arn}:*"]
  }

  dynamic "statement" {
    for_each = length(var.api_secrets) > 0 ? [1] : []
    content {
      sid       = "Secrets"
      actions   = ["secretsmanager:GetSecretValue"]
      resources = values(var.api_secrets)
    }
  }
}

resource "aws_iam_role_policy" "execution" {
  name   = "${var.name}-task-execution"
  role   = aws_iam_role.execution.id
  policy = data.aws_iam_policy_document.execution.json
}

# Task role: the application itself calls no AWS APIs, so it gets no permissions.
resource "aws_iam_role" "task" {
  name               = "${var.name}-task"
  assume_role_policy = data.aws_iam_policy_document.ecs_tasks_assume.json
}

# ── Networking ──────────────────────────────────────────────────────────────
resource "aws_security_group" "tasks" {
  name        = "${var.name}-tasks"
  description = "Meetly ECS tasks"
  vpc_id      = var.vpc_id
  tags        = { Name = "${var.name}-tasks" }

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_vpc_security_group_ingress_rule" "from_alb" {
  security_group_id            = aws_security_group.tasks.id
  description                  = "nginx gateway from the load balancer"
  ip_protocol                  = "tcp"
  from_port                    = local.web_port
  to_port                      = local.web_port
  referenced_security_group_id = var.alb_security_group_id
}

resource "aws_vpc_security_group_egress_rule" "alb_to_tasks" {
  security_group_id            = var.alb_security_group_id
  description                  = "Load balancer to the nginx gateway"
  ip_protocol                  = "tcp"
  from_port                    = local.web_port
  to_port                      = local.web_port
  referenced_security_group_id = aws_security_group.tasks.id
}

resource "aws_vpc_security_group_egress_rule" "tasks_https" {
  security_group_id = aws_security_group.tasks.id
  description       = "Image pulls, CloudWatch Logs, Secrets Manager"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
  cidr_ipv4         = "0.0.0.0/0"
}

# ── Cluster / task / service ───────────────────────────────────────────────
resource "aws_ecs_cluster" "this" {
  name = var.name

  setting {
    name  = "containerInsights"
    value = "enabled"
  }
}

resource "aws_ecs_cluster_capacity_providers" "this" {
  cluster_name       = aws_ecs_cluster.this.name
  capacity_providers = ["FARGATE"]

  default_capacity_provider_strategy {
    capacity_provider = "FARGATE"
    weight            = 1
  }
}

resource "aws_ecs_task_definition" "app" {
  family                   = var.name
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = var.task_cpu
  memory                   = var.task_memory
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = var.cpu_architecture
  }

  # Writable scratch space for the read-only containers.
  volume {
    name = "api-tmp"
  }
  volume {
    name = "web-tmp"
  }

  container_definitions = jsonencode([
    merge(local.hardening, {
      name         = "api"
      image        = var.api_image
      essential    = true
      portMappings = [{ containerPort = local.api_port, protocol = "tcp", name = "api" }]
      environment = [
        for k, v in merge(var.api_environment, { API_PORT = tostring(local.api_port) }) : { name = k, value = v }
      ]
      secrets     = [for k, arn in var.api_secrets : { name = k, valueFrom = arn }]
      mountPoints = [{ sourceVolume = "api-tmp", containerPath = "/tmp", readOnly = false }]
      healthCheck = {
        command     = ["CMD-SHELL", "wget -qO- http://127.0.0.1:${local.api_port}/api/health >/dev/null || exit 1"]
        interval    = 15
        timeout     = 3
        retries     = 3
        startPeriod = 10
      }
      stopTimeout      = 30
      logConfiguration = local.log_config
    }),
    merge(local.hardening, {
      name         = "web"
      image        = var.web_image
      essential    = true
      portMappings = [{ containerPort = local.web_port, protocol = "tcp", name = "web" }]
      environment  = [{ name = "API_UPSTREAM", value = "127.0.0.1:${local.api_port}" }]
      mountPoints  = [{ sourceVolume = "web-tmp", containerPath = "/tmp", readOnly = false }]
      dependsOn    = [{ containerName = "api", condition = "HEALTHY" }]
      healthCheck = {
        command     = ["CMD-SHELL", "wget -qO- http://127.0.0.1:${local.web_port}/healthz >/dev/null || exit 1"]
        interval    = 15
        timeout     = 3
        retries     = 3
        startPeriod = 5
      }
      logConfiguration = local.log_config
    }),
  ])
}

resource "aws_ecs_service" "app" {
  name                    = var.name
  cluster                 = aws_ecs_cluster.this.id
  task_definition         = aws_ecs_task_definition.app.arn
  desired_count           = var.desired_count
  launch_type             = "FARGATE"
  platform_version        = "LATEST"
  propagate_tags          = "SERVICE"
  enable_ecs_managed_tags = true
  wait_for_steady_state   = var.wait_for_steady_state

  # Meetings live in process memory: never run old and new tasks side by side,
  # or participants of one meeting could land on different tasks.
  deployment_minimum_healthy_percent = 0
  deployment_maximum_percent         = 100
  health_check_grace_period_seconds  = 30

  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  network_configuration {
    subnets          = var.subnet_ids
    security_groups  = [aws_security_group.tasks.id]
    assign_public_ip = var.assign_public_ip
  }

  load_balancer {
    target_group_arn = var.target_group_arn
    container_name   = "web"
    container_port   = local.web_port
  }

  depends_on = [aws_iam_role_policy.execution, aws_ecs_cluster_capacity_providers.this]
}
