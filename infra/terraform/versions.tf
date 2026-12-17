terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.75"
    }
  }

  # State is local by default (one workspace per target; the emulator uses
  # workspace "emulator"). For real AWS, copy backend.tf.example to backend.tf.
}
