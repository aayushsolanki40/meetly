#!/usr/bin/env python3
"""Print the image manifest for one platform from a `docker save` OCI archive on stdin.

    docker save --platform linux/arm64 meetly-web:1.0.0 | python3 oci-manifest.py linux/arm64

Used to register images in the AWS Emulator's ECR with `aws ecr put-image`, because
its registry stores pushed layers but does not accept manifest uploads.
The manifest is printed byte-for-byte so its digest matches the local image.
"""
import json
import sys
import tarfile

INDEX_TYPES = {
    "application/vnd.oci.image.index.v1+json",
    "application/vnd.docker.distribution.manifest.list.v2+json",
}
MAX_JSON_BLOB = 1 << 20  # manifests/indexes are tiny; layers are skipped


def main() -> int:
    want_os, want_arch = (sys.argv[1] if len(sys.argv) > 1 else "linux/arm64").split("/")[:2]
    blobs: dict[str, bytes] = {}
    index = None
    with tarfile.open(fileobj=sys.stdin.buffer, mode="r|") as tar:
        for member in tar:
            if not member.isfile():
                continue
            if member.name == "index.json":
                index = json.load(tar.extractfile(member))
            elif member.name.startswith("blobs/sha256/") and member.size <= MAX_JSON_BLOB:
                blobs["sha256:" + member.name.rsplit("/", 1)[1]] = tar.extractfile(member).read()
    if index is None:
        sys.exit("no index.json in archive (is this an OCI `docker save` output?)")

    def resolve(descriptors):
        for desc in descriptors:
            platform = desc.get("platform")
            if platform and (platform.get("os"), platform.get("architecture")) != (want_os, want_arch):
                continue
            raw = blobs.get(desc["digest"])
            if raw is None:
                continue
            doc = json.loads(raw)
            if doc.get("mediaType", desc.get("mediaType")) in INDEX_TYPES or "manifests" in doc:
                found = resolve(doc["manifests"])
                if found:
                    return found
            elif "layers" in doc and "config" in doc:
                # Skip build attestations (their config is an in-toto document).
                if doc["config"].get("mediaType", "").endswith("in-toto+json"):
                    continue
                return raw
        return None

    manifest = resolve(index["manifests"])
    if manifest is None:
        sys.exit(f"no {want_os}/{want_arch} image manifest found")
    sys.stdout.write(manifest.decode())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
