output "vpc_id" {
  description = "VPC ID."
  value       = aws_vpc.this.id
}

output "public_subnet_ids" {
  description = "Public subnet IDs (load balancer)."
  value       = aws_subnet.public[*].id
}

output "private_subnet_ids" {
  description = "Private subnet IDs (ECS tasks); empty when the NAT gateway is disabled."
  value       = aws_subnet.private[*].id
}

output "task_subnet_ids" {
  description = "Subnets ECS tasks should run in."
  value       = var.enable_nat_gateway ? aws_subnet.private[*].id : aws_subnet.public[*].id
}

output "availability_zones" {
  description = "Availability zones in use."
  value       = local.azs
}
