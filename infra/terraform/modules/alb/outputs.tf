output "dns_name" {
  description = "Public DNS name of the load balancer."
  value       = aws_lb.this.dns_name
}

output "zone_id" {
  description = "Route 53 hosted zone ID of the load balancer (for alias records)."
  value       = aws_lb.this.zone_id
}

output "arn" {
  description = "Load balancer ARN."
  value       = aws_lb.this.arn
}

output "security_group_id" {
  description = "Security group attached to the load balancer."
  value       = aws_security_group.alb.id
}

output "target_group_arn" {
  description = "Target group for the web gateway."
  value       = aws_lb_target_group.web.arn
}

output "scheme" {
  description = "http or https, depending on whether a certificate is configured."
  value       = local.https ? "https" : "http"
}
