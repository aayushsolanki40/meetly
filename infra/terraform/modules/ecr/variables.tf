variable "name" {
  description = "Name prefix; repositories are <name>/api and <name>/web."
  type        = string
}

variable "repositories" {
  description = "Repository suffixes to create."
  type        = set(string)
  default     = ["api", "web"]
}

variable "force_delete" {
  description = "Delete repositories even if they contain images."
  type        = bool
  default     = false
}

variable "keep_images" {
  description = "Number of tagged images to keep per repository."
  type        = number
  default     = 20
}
