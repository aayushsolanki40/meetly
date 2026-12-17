locals {
  # Set by infra/emulator/env.sh (TF_VAR_aws_endpoint_url). null ⇒ real AWS.
  emulated = var.aws_endpoint_url != null

  tags = merge(
    {
      Project     = var.project
      Environment = var.environment
      ManagedBy   = "terraform"
      Repository  = "github.com/aayushsolanki40/meetly"
    },
    var.extra_tags,
  )
}

provider "aws" {
  region = var.aws_region

  # The AWS Emulator serves HTTPS with a per-run CA (~/.aws/emulator/<port>/ca.pem).
  custom_ca_bundle = var.aws_ca_bundle

  skip_metadata_api_check = local.emulated
  s3_use_path_style       = local.emulated

  # Route every service this stack uses to the emulator's single endpoint.
  dynamic "endpoints" {
    for_each = local.emulated ? [var.aws_endpoint_url] : []
    content {
      ec2            = endpoints.value
      ecr            = endpoints.value
      ecs            = endpoints.value
      elbv2          = endpoints.value
      iam            = endpoints.value
      cloudwatchlogs = endpoints.value
      secretsmanager = endpoints.value
      sts            = endpoints.value
    }
  }

  default_tags {
    tags = local.tags
  }
}
