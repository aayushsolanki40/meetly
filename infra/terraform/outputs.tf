output "app_url" {
  description = "URL users open to start a meeting."
  value       = local.public_url
}

output "alb_dns_name" {
  description = "Load balancer DNS name (point your domain's CNAME / alias here)."
  value       = module.alb.dns_name
}

output "alb_zone_id" {
  description = "Load balancer hosted zone ID, for a Route 53 alias record."
  value       = module.alb.zone_id
}

output "ecr_repository_urls" {
  description = "Push meetly-api and meetly-web images here."
  value       = module.ecr.repository_urls
}

output "images" {
  description = "Image references the task definition runs."
  value       = { api = local.api_image, web = local.web_image }
}

output "ecs_cluster_name" {
  description = "ECS cluster name."
  value       = module.ecs.cluster_name
}

output "ecs_service_name" {
  description = "ECS service name."
  value       = module.ecs.service_name
}

output "task_definition_arn" {
  description = "Deployed task definition revision."
  value       = module.ecs.task_definition_arn
}

output "log_group_name" {
  description = "CloudWatch log group (aws logs tail <name> --follow)."
  value       = module.ecs.log_group_name
}

output "vpc_id" {
  description = "VPC ID."
  value       = module.network.vpc_id
}

output "target" {
  description = "Where this state was applied: aws or emulator."
  value       = local.emulated ? "emulator (${var.aws_endpoint_url})" : "aws (${var.aws_region})"
}
